---
name: ready-made
description: Free fonts, icons, sounds, music, 3D models, textures and animation libraries, and when 2D, 2.5D or 3D fits. Saves usage because less is made by hand.
when: animat, video, film, trailer, promo, motion, 3d, 2.5d, 2d, blender, scene, model, sound effect, sfx, music, font, icon, website, web site, landing page, game, texture
---
Keep in mind, not a rule: making a model, an icon set, music or a sound by hand costs a lot of the user's usage, and a good free one often looks better. Look for one first when the thing is ordinary (a chair, a click, a home icon, a wood floor). Make it yourself when it has to be special, when the user wants it made, or when it is quicker than searching. Two or three searches are enough.

Which kind of animation
- 2D (CSS, SVG, canvas, GSAP): text, logos, charts, interfaces, characters made of flat shapes. The cheapest, and often the clearest.
- 2.5D (flat layers with depth: CSS perspective and translateZ, or planes in three.js): photos, screenshots, app windows, landscapes with parallax. Use it when flat feels empty but no object has to turn around.
- 3D: three.js in a page for objects that turn, light and simple scenes. Blender for real light, materials, physics or close-ups. Use it when the shape itself is the point.
Mixing is good: a 3D object with 2D text over it.

Libraries (in a page, from cdn.jsdelivr.net/npm/NAME)
gsap (timelines, text, scroll), animejs, three (3D, loads .glb), pixi.js (many 2D things at once), p5 (drawing with code), lottie-web (plays Lottie files), matter-js (2D physics). In "page film" these load by themselves. Other files must be in the project folder.

Fonts
Google Fonts, or @fontsource-variable/NAME from jsdelivr. Choose by character, not by habit. Instead of Inter or Poppins every time, look at: Fraunces, Instrument Serif, Bricolage Grotesque, Space Mono, Syne, Unbounded, Archivo (wide), Anton, DM Serif Display, Newsreader, Familjen Grotesk, Big Shoulders. One with character for titles, a calm one for the rest.

Icons
Lucide (lucide-static), or any set at api.iconify.design/SET/NAME.svg. Brand logos: simple-icons.

3D models, textures, light
- Poly Haven: models, textures and HDRI light, CC0. List: api.polyhaven.com/assets?t=models (or textures, hdris). Files of one: api.polyhaven.com/files/ID. Take 1k or 2k, not 8k.
- ambientCG (textures, CC0), Kenney and Quaternius (simple game models, CC0), Poly Pizza (low poly, some need a credit).

Sound
- Effects: Mixkit, Kenney (interface sounds, CC0), Freesound (needs an account, check each license).
- Music: Incompetech (needs a credit), Mixkit.
- Simple whooshes, clicks, hits and risers can be made with FFmpeg or Web Audio in a few lines. A connector for sound or pictures may cost the user credits: say so first.

When you use something
- Check its license on its own page. CC0 is free for everything. CC BY needs a credit: write it in CREDITS.md in the project.
- Only from the source's own site, only the file you need, into an assets folder in the project. Never run a downloaded program.
- Make it fit: same light, colors and scale as the rest. A pasted-in look is worse than a simple one.
