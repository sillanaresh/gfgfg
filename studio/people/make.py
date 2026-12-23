"""bl studio/people/make.py kittu [apparao …] [--ss 2]"""
import sys, time; sys.path.insert(0, 'studio')
import blkit, importlib
a = sys.argv[1:]; ss = int(a[a.index('--ss') + 1]) if '--ss' in a else 1
for who in [x for i, x in enumerate(a) if not x.startswith('--') and (i == 0 or a[i - 1] != '--ss')]:
    t = time.time(); blkit.clean(); importlib.import_module('people.who.' + who).make(ss); print(who, f'{time.time() - t:.0f} s')
