#!/bin/sh
set -e
# export (no solo ':') para que envsubst, que corre como proceso hijo y lee del
# entorno, vea la variable. Sin export quedaba vacia -> "proxy_pass ;".
export API_GATEWAY_UPSTREAM="${API_GATEWAY_UPSTREAM:-http://api-gateway:3000}"
envsubst '${API_GATEWAY_UPSTREAM}' < /etc/nginx/conf.d/default.conf.template > /etc/nginx/conf.d/default.conf
exec nginx -g "daemon off;"
