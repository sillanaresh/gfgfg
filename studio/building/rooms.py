"""What the rooms team has delivered, for the bake. Nothing yet means default lamps and empty rooms."""
import json, os
import plan as B
MAN = B.ROOT + '/assets/rooms/manifest.json'
def manifest(): return json.load(open(MAN)) if os.path.exists(MAN) else {}
def lamps(f, side): return []
def models(): return []
