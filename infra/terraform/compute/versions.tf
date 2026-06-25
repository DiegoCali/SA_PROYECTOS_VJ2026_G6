terraform {
  required_version = ">= 1.6.0"

  required_providers {
    google = {
      source                = "hashicorp/google"
      version               = "~> 5.30"
      configuration_aliases = [google.main]
    }
    random = {
      source                = "hashicorp/random"
      version               = "~> 3.6"
      configuration_aliases = [random.main]
    }
    tls = {
      source                = "hashicorp/tls"
      version               = "~> 4.0"
      configuration_aliases = [tls.main]
    }
  }
}
