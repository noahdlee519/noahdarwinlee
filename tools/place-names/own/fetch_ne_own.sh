#!/bin/sh
# Natural Earth 1:10m country and first-level division polygons (GitHub), into $OWN_WORK/ne/
set -e
W=${OWN_WORK:-/home/claude/work/own}
mkdir -p $W/ne
for f in ne_10m_admin_0_countries ne_10m_admin_1_states_provinces; do
  [ -f $W/ne/$f.geojson ] || curl -s -f -o $W/ne/$f.geojson https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/$f.geojson
done
