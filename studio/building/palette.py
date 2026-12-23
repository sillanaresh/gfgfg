"""Colours. Each landing has its own oil-paint dado; each flat has its own walls and floor."""
CREAM, TURQ, OXIDE, TEAK, BRASS, IRON = '#eadfc8', '#2f9c95', '#8c3b2a', '#ffffff', '#b98a45', '#23292a'
# dado, line above it, upper wall, floor field, floor border, thin strip
LAND = [
    dict(dado='#d8cba9', line=TURQ, up='#e6dbc2', field='#e2d8c0', border='#2f7f79', strip='#9c4636'),
    dict(dado='#b98b3a', line='#6b3a24', up='#e4dac2', field='#ddd2b8', border='#8a5a2c', strip='#3f3a34'),
    dict(dado='#ad6a68', line='#5d2f33', up='#e6dac8', field='#e0d5c4', border='#8a4a4a', strip='#3f3a34'),
    dict(dado='#3d918a', line='#e8dcc0', up='#e3dcc8', field='#dcd6c0', border='#38726c', strip='#a8432f'),
    dict(dado='#50704f', line='#1f2d22', up='#dcd8c0', field='#d8d2ba', border='#44593f', strip='#b08a3c'),
    dict(dado='#5d7c95', line='#e8e2d0', up='#dfdccc', field='#dcd8ca', border='#48606f', strip='#8c3b2a'),
    dict(dado='#b86643', line='#5b2a1c', up='#e9dcc2', field='#e2d5ba', border='#9a4d33', strip='#3d6b52'),
    dict(dado='#93b3bd', line='#5e7f8c', up='#dee0d6', field='#c9c5b8', border='#7e7a70', strip='#5a564e'),
]
# lower wall (or None), height of it, upper wall, wall layer, floor layer, floor tint, woodwork
ROOM = {
    (0, 'west'): ('#7fa58b', 1.25, '#e4dcc0', 'wall', 'chequer', '#ffffff', 'teak'), (0, 'east'): (None, 0, '#e8e2d2', 'wall', 'terrazzo', '#cfc8b6', '#dcd3bd'),
    (1, 'west'): (None, 0, '#cfc8b4', 'peeled', 'screed', '#c9c4ba', '#5f7f78'), (1, 'east'): ('#9dbfae', 1.4, '#ebe8da', 'wall', 'tileB', '#ffffff', '#e4dfd0'),
    (2, 'west'): (None, 0, '#cf9c93', 'wall', 'ips', '#8f3f2d', 'teak'), (2, 'east'): (None, 0, '#5f7486', 'wall', 'tileA', '#ffffff', '#cfc8b6'),
    (3, 'west'): ('#b9552f', .9, '#dfae4c', 'wall', 'ips', '#8c3b2a', '#4f7f78'), (3, 'east'): (None, 0, '#b4c4c2', 'peeled', 'tileB', '#ffffff', '#8c8a7c'),
    (4, 'west'): ('#6d5a3c', 1.1, '#cfc09a', 'wall', 'ips', '#7a4231', 'teak'), (4, 'east'): (None, 0, '#4a2b28', 'wall', 'ips', '#4b3a34', '#2e2a28'),
    (5, 'west'): (None, 0, '#7f9480', 'wall', 'tileA', '#ffffff', 'teak'), (5, 'east'): ('#e7dcc2', .95, '#8fb6c4', 'wall', 'ips', '#8a4030', '#e6ddc6'),
    (6, 'west'): (None, 0, '#d8c3b4', 'paper', 'tileA', '#ffffff', 'teak'), (6, 'east'): (None, 0, '#e9dfcb', 'wall', 'terrazzo', '#d8cdb8', '#a8624a'),
    (7, 'west'): ('#8fb4c6', 1.2, '#d9dcd2', 'peeled', 'screed', '#c4beb2', '#5b8a86'),
}
CEIL = '#ece7da'
DOOR = [('#ffffff', 'teak'), ('#4f7d86', 'gloss'), ('#ffffff', 'teak'), ('#7c2f28', 'gloss'), ('#2f5b4a', 'gloss'), ('#ffffff', 'teak'), ('#ffffff', 'teak'), ('#6f8f8c', 'gloss')]
