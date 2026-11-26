locals {
  env_config = {
    production = {
      single_nat_gateway      = false # One NAT Gateway per AZ (survives single-AZ outage)
      one_nat_gateway_per_az  = true
      system_node_min         = 2 # Multi-AZ controller redundancy
      system_node_desired     = 2
      alb_controller_replicas = 2
    }
    portfolio = {
      single_nat_gateway      = true # Saves ~$32/mo during 48h burst
      one_nat_gateway_per_az  = false
      system_node_min         = 1
      system_node_desired     = 1
      alb_controller_replicas = 1
    }
  }

  cfg = local.env_config[var.environment]
}
