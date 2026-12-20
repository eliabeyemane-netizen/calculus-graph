# Calculus Graph

An [Obsidian](https://obsidian.md) plugin that shows your whole vault in 3D. Each top folder becomes a calculus shape, like a torus, a saddle or Gabriel's horn. Each note is a glowing dot on its shape, and links between notes are arcs.

## What you can do

- Drag to rotate and scroll to zoom.
- Switch to Fly mode and move with W, A, S and D.
- Click a dot to preview the note, or double-click to open it.
- Click a shape to watch a short demo of the math behind it.
- Search for a note by name.

## Install by hand

1. Download `main.js`, `manifest.json` and `styles.css` from this repo.
2. Put them in `.obsidian/plugins/calculus-graph/` inside your vault.
3. Restart Obsidian and turn on **Calculus Graph** in Settings > Community plugins.

Open it with the sigma icon on the left, or with the command "Open Calculus Graph".

## Change the code

Edit `src.js`, not `main.js`. Then build on Windows:

```powershell
.\build.ps1 -Vault "C:\path\to\your\vault"
```

Turn the plugin off and on again to see your change.

## Known issues

- It opens by itself every time Obsidian starts. There is no setting to turn that off yet.
- It has only been used on Windows.

## Credits

Made by Silas E. Abreham with help from Claude, an AI coding assistant. It uses [three.js](https://threejs.org), which is also under the MIT license.

## License

[MIT](LICENSE)
