output "server_public_ip" {
  description = "Public IP of the k3s control-plane server"
  value       = aws_instance.k3s_server.public_ip
}

output "agent_public_ip" {
  description = "Public IP of the k3s worker agent"
  value       = aws_instance.k3s_agent.public_ip
}

output "fetch_kubeconfig_command" {
  description = "Copy kubeconfig locally and rewrite 127.0.0.1 to the server public IP"
  value       = "scp -o StrictHostKeyChecking=no ubuntu@${aws_instance.k3s_server.public_ip}:/etc/rancher/k3s/k3s.yaml ~/.kube/aws-k3s.yaml && sed -i '' 's/127.0.0.1/${aws_instance.k3s_server.public_ip}/g' ~/.kube/aws-k3s.yaml"
}
