"""Bake project recipes for the offline room prototype."""
import json
from pathlib import Path
root = Path(__file__).resolve().parents[1]
prices = json.loads((root/'data/suppliers.json').read_text())['suppliers'][1]['prices']
menu = []
for key in ['caprese-salad','house-focaccia','margherita','sea-bass','truffle-risotto']:
    dish = json.loads((root/'data/recipes'/f'{key}.json').read_text())
    cost = sum(i['quantity']*prices[i['ingredientId']] for i in dish['ingredients'])
    menu.append(dict(name=dish['name'], price=dish['menuPrice'], cost=round(cost,2),
                     time=dish['prepMinutes'], station=dish['station']))
(root/'web/room/menu.js').write_text('const menu = '+json.dumps(menu,indent=2)+';\n')
# Ingredient prices are in the same units as the five stock recipes.
sources = json.loads((root/'data/suppliers.json').read_text())['suppliers']
keys = ['flour','tomato','mozzarella','basil','olive-oil','arborio-rice','parmesan',
        'truffle','sea-bass','lemon','butter','cured-ham']
with (root/'web/room/menu.js').open('a') as output:
    output.write('const sources = '+json.dumps([dict(name=s['name'], prices={k:s['prices'][k] for k in keys}) for s in sources[:3]],indent=2)+';\n')
