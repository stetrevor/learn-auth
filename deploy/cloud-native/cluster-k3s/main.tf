data "aws_vpc" "default" {
  default = true
}

data "aws_ami" "ubuntu_arm64" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-arm64-server-*"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}

data "cloudflare_zone" "main" {
  filter = {
    name = var.domain_name
  }
}

resource "random_password" "k3s_token" {
  length  = 48
  special = false
}

resource "aws_key_pair" "k3s" {
  key_name   = "learn-auth-k3s-key"
  public_key = trimspace(file(pathexpand(var.ssh_public_key_path)))
}

# Security Group: public ingress (22, 80, 443, 6443) + private intra-cluster VXLAN/kubelet
resource "aws_security_group" "k3s_cluster" {
  name        = "learn-auth-k3s-sg"
  description = "k3s server and agent security group"
  vpc_id      = data.aws_vpc.default.id

  # External SSH, HTTP, HTTPS, and Kubernetes API
  dynamic "ingress" {
    for_each = [22, 80, 443, 6443]
    content {
      from_port   = ingress.value
      to_port     = ingress.value
      protocol    = "tcp"
      cidr_blocks = ["0.0.0.0/0"]
    }
  }

  # Intra-cluster Flannel VXLAN overlay network (server <-> agent)
  ingress {
    from_port = 8472
    to_port   = 8472
    protocol  = "udp"
    self      = true
  }

  # Intra-cluster kubelet metrics, logs, and exec (server -> agent)
  ingress {
    from_port = 10250
    to_port   = 10250
    protocol  = "tcp"
    self      = true
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# 1. Control Plane Node (k3s server, tainted so user pods run on the agent)
resource "aws_instance" "k3s_server" {
  ami                         = data.aws_ami.ubuntu_arm64.id
  instance_type               = var.instance_type
  key_name                    = aws_key_pair.k3s.key_name
  vpc_security_group_ids      = [aws_security_group.k3s_cluster.id]
  associate_public_ip_address = true

  root_block_device {
    volume_size = 20
    volume_type = "gp3"
  }

  user_data = <<-EOF
    #!/bin/bash
    set -euxo pipefail

    TOKEN=$(curl -s -X PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 21600")
    PUBLIC_IP=$(curl -s -H "X-aws-ec2-metadata-token: $${TOKEN}" http://169.254.169.254/latest/meta-data/public-ipv4)

    curl -sfL https://get.k3s.io | \
      K3S_TOKEN="${random_password.k3s_token.result}" \
      INSTALL_K3S_EXEC="server --disable=traefik --write-kubeconfig-mode=644 --tls-san=$${PUBLIC_IP} --node-taint CriticalAddonsOnly=true:NoExecute" \
      sh -
  EOF

  tags = {
    Name = "learn-auth-k3s-server"
    Role = "server"
  }
}

# 2. Worker Node (k3s agent joining the server over private VPC IP)
resource "aws_instance" "k3s_agent" {
  ami                         = data.aws_ami.ubuntu_arm64.id
  instance_type               = var.instance_type
  key_name                    = aws_key_pair.k3s.key_name
  vpc_security_group_ids      = [aws_security_group.k3s_cluster.id]
  associate_public_ip_address = true
  depends_on                  = [aws_instance.k3s_server]
  iam_instance_profile        = aws_iam_instance_profile.k3s_agent.name

  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 2
  }

  root_block_device {
    volume_size = 20
    volume_type = "gp3"
  }

  user_data = <<-EOF
    #!/bin/bash
    set -euxo pipefail

    SERVER_IP="${aws_instance.k3s_server.private_ip}"

    # Wait until the k3s API server is listening on port 6443
    until nc -z -w 2 "$${SERVER_IP}" 6443; do
      sleep 5
    done

    curl -sfL https://get.k3s.io | \
      K3S_URL="https://$${SERVER_IP}:6443" \
      K3S_TOKEN="${random_password.k3s_token.result}" \
      INSTALL_K3S_EXEC="agent" \
      sh -
  EOF

  tags = {
    Name = "learn-auth-k3s-agent"
    Role = "agent"
  }
}

# 3. Cloudflare DNS Records pointing to the agent node where Traefik and workloads run
resource "cloudflare_dns_record" "authn_service" {
  zone_id = data.cloudflare_zone.main.zone_id
  name    = "authn-service"
  type    = "A"
  content = aws_instance.k3s_agent.public_ip
  ttl     = 60
  proxied = false
}

resource "cloudflare_dns_record" "note_service" {
  zone_id = data.cloudflare_zone.main.zone_id
  name    = "note-service"
  type    = "A"
  content = aws_instance.k3s_agent.public_ip
  ttl     = 60
  proxied = false
}
