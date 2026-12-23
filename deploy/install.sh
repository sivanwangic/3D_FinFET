#!/bin/sh
set -eu
cd "$(dirname "$0")"
address=${1:?Provide LAN IPv4 address and prefix length}
port=${2:-8310}
python3 -c 'import ipaddress,sys; addr=ipaddress.IPv4Interface(sys.argv[1]); assert addr.ip.is_private and 1024 <= int(sys.argv[2]) <= 65535' "$address" "$port"
site="$HOME/.local/share/chip-atlas"
unit="$HOME/.config/systemd/user/chip-atlas.service"
mkdir -p "$site" "$(dirname "$unit")"
install -m 0644 ../index.html serve.py "$site"
cat > "$unit" <<UNIT
[Unit]
Description=Chip Atlas LAN classroom
[Service]
ExecStart=/usr/bin/python3 %h/.local/share/chip-atlas/serve.py $address $port
Restart=on-failure
RestartSec=10
NoNewPrivileges=yes
UMask=0077
[Install]
WantedBy=default.target
UNIT
systemctl --user daemon-reload
systemctl --user enable chip-atlas.service
systemctl --user restart chip-atlas.service
systemctl --user is-active chip-atlas.service
