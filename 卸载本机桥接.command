#!/bin/sh
cd "$(dirname "$0")" || exit 1
/usr/bin/python3 native/install.py --uninstall
