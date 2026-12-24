"""bl studio/people/make.py kittu [apparao …] [--ss 2]"""
import sys, time; sys.path.insert(0, 'studio')
import blkit, importlib, importlib.util, traceback
a = sys.argv[1:]; ss = int(a[a.index('--ss') + 1]) if '--ss' in a else 1
for who in [x for i, x in enumerate(a) if not x.startswith('--') and (i == 0 or a[i - 1] != '--ss')]:
    t = time.time(); blkit.clean()
    try:
        own = importlib.util.find_spec('people.who.' + who); (importlib.import_module('people.who.' + who).make if own else getattr(importlib.import_module('people.who.cast'), who))(ss); print(who, f'{time.time() - t:.0f} s', flush=True)
    except Exception: traceback.print_exc(); print('FAILED', who, flush=True)
