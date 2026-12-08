# Data entry plugin for Gramps Web

Enter a whole family in one go: the father and mother, each either a new
person or someone already in the tree, the relationship and marriage date,
and any number of children. Saving adds everything at once, then opens the
new family.

The plugin adds the view **Data entry**. Owners can put it in the main menu
under Settings → Plugins.

## Dates

Dates are typed as `1850`, `1850-03`, `1850-03-12` or `12.3.1850`,
optionally after `abt`, `ca.` or `~` (about), `bef` or `<` (before), and
`aft` or `>` (after).

## Development

```sh
npm install
npm run dev     # builds on changes and serves the plugin on port 8002
npm test
npm run check   # the checks of the plugin mirror
```

With `pluginDevUrl: 'http://localhost:8002/plugin.js'` in the frontend
config, a local Gramps Web loads the plugin from there.
