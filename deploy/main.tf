terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.0"
    }
  }
}

variable "cloudflare_api_token" {
  type        = string
  description = "Cloudflare API token with DNS edit permissions"
  sensitive   = true
}

provider "cloudflare" {
  api_token = var.cloudflare_api_token
}

data "cloudflare_zone" "main" {
  filter = {
    name = "trevorops.dev"
  }
}

# Primary A record pointing to the EC2 public IP
# Resolves to: learn-auth.trevorops.dev
resource "cloudflare_dns_record" "learn_auth" {
  zone_id = data.cloudflare_zone.main.zone_id
  name    = "learn-auth"
  content = aws_instance.app_server.public_ip
  type    = "A"
  proxied = false
  ttl     = 1
}

# Auth Service CNAME
# Resolves to: authn-service.trevorops.dev
resource "cloudflare_dns_record" "authn_service" {
  zone_id = data.cloudflare_zone.main.zone_id
  name    = "authn-service"
  content = "learn-auth.trevorops.dev"
  type    = "CNAME"
  proxied = false
  ttl     = 1
}

# Note Service CNAME
# Resolves to: note-service.trevorops.dev
resource "cloudflare_dns_record" "note_service" {
  zone_id = data.cloudflare_zone.main.zone_id
  name    = "note-service"
  content = "learn-auth.trevorops.dev"
  type    = "CNAME"
  proxied = false
  ttl     = 1
}

# Traefik Dashboard CNAME
# Resolves to: traefik.trevorops.dev
resource "cloudflare_dns_record" "dashboard" {
  zone_id = data.cloudflare_zone.main.zone_id
  name    = "traefik"
  content = "learn-auth.trevorops.dev"
  type    = "CNAME"
  proxied = false
  ttl     = 1
}

provider "aws" {
  region  = var.aws_region
  profile = "learn-auth"

  default_tags {
    tags = {
      Service     = var.project_name
      Environment = "Prod"
    }
  }
}

# --- Variables ---

variable "aws_region" {
  type        = string
  description = "Target AWS region"
  default     = "us-east-1"
}

variable "project_name" {
  type        = string
  description = "Resource naming identifier"
  default     = "app-demo"
}

variable "instance_type" {
  type        = string
  description = "Instance type with 2 GiB RAM"
  default     = "t3a.small" # 2 vCPU, 2 GiB RAM (~$0.0188/hr)
}

# --- VPC & AMI Data Sources ---

data "aws_vpc" "default" {
  default = true
}

data "aws_subnets" "default" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }
}

data "aws_ami" "amazon_linux_2023" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}

# --- IAM Role for Browser-Based SSM Shell Access ---

resource "aws_iam_role" "ssm_role" {
  name = "${var.project_name}-ec2-ssm-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Action = "sts:AssumeRole"
      Effect = "Allow"
      Principal = {
        Service = "ec2.amazonaws.com"
      }
    }]
  })
}

resource "aws_iam_role_policy_attachment" "ssm_policy_attach" {
  role       = aws_iam_role.ssm_role.name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_instance_profile" "instance_profile" {
  name = "${var.project_name}-instance-profile"
  role = aws_iam_role.ssm_role.name
}

# --- Security Group ---

resource "aws_security_group" "web_sg" {
  name        = "${var.project_name}-sg"
  description = "Allow inbound HTTP/HTTPS; administration via SSM"
  vpc_id      = data.aws_vpc.default.id

  ingress {
    description = "HTTP Inbound"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS Inbound"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description      = "Allow all outbound (required for package updates, git, docker pulls)"
    from_port        = 0
    to_port          = 0
    protocol         = "-1"
    cidr_blocks      = ["0.0.0.0/0"]
    ipv6_cidr_blocks = ["::/0"]
  }

  tags = {
    Name = "${var.project_name}-sg"
  }
}

# --- EC2 Compute Instance ---

resource "aws_instance" "app_server" {
  ami                    = data.aws_ami.amazon_linux_2023.id
  instance_type          = var.instance_type
  subnet_id              = element(data.aws_subnets.default.ids, 0)
  vpc_security_group_ids = [aws_security_group.web_sg.id]
  iam_instance_profile   = aws_iam_instance_profile.instance_profile.name

  root_block_device {
    volume_size           = 8
    volume_type           = "gp3"
    delete_on_termination = true

    # Explicit tags for Infracost AST parser on block devices
    tags = {
      Name        = "${var.project_name}-root-volume"
      Service     = var.project_name
      Environment = "Prod"
    }
  }

  user_data = <<-EOF
              #!/bin/bash
              dnf update -y
              dnf install -y docker git
              systemctl enable --now docker
              usermod -aG docker ec2-user

              # Install Docker Compose & Buildx Plugins globally
              DOCKER_CONFIG=/usr/local/lib/docker/cli-plugins
              mkdir -p $DOCKER_CONFIG

              ARCH=$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/')

              # Latest Docker Compose
              curl -sSL "https://github.com/docker/compose/releases/latest/download/docker-compose-linux-$(uname -m)" -o $DOCKER_CONFIG/docker-compose
              chmod +x $DOCKER_CONFIG/docker-compose

              # Latest Docker Buildx
              BUILDX_URL=$(curl -s https://api.github.com/repos/docker/buildx/releases/latest | grep "browser_download_url.*linux-$ARCH\"" | cut -d '"' -f 4)
              curl -sSL "$BUILDX_URL" -o $DOCKER_CONFIG/docker-buildx
              chmod +x $DOCKER_CONFIG/docker-buildx
              EOF

  tags = {
    Name = "${var.project_name}-server"
  }
}

# --- Outputs ---

output "public_ip" {
  description = "Public IP address for web traffic"
  value       = aws_instance.app_server.public_ip
}

output "instance_id" {
  description = "EC2 Instance ID"
  value       = aws_instance.app_server.id
}

output "ssm_console_url" {
  description = "Direct AWS Console link to open a browser shell session"
  value       = "https://${var.aws_region}.console.aws.amazon.com/systems-manager/session-manager/${aws_instance.app_server.id}?region=${var.aws_region}"
}
