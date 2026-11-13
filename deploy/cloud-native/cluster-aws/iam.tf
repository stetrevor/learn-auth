resource "aws_iam_role" "k3s_agent" {
  name = "learn-auth-k3s-agent-role"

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

resource "aws_iam_role_policy" "ssm_read" {
  name = "learn-auth-ssm-read"
  role = aws_iam_role.k3s_agent.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Action = [
          "ssm:GetParameter",
          "ssm:GetParameters",
          "ssm:GetParametersByPath"
        ]
        Resource = "arn:aws:ssm:${var.aws_region}:*:parameter/learn-auth/prod/*"
      },
      {
        Effect   = "Allow"
        Action   = "ssm:DescribeParameters"
        Resource = "*"
      }
    ]
  })
}

resource "aws_iam_instance_profile" "k3s_agent" {
  name = "learn-auth-k3s-agent-profile"
  role = aws_iam_role.k3s_agent.name
}
