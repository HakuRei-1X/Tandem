---
name: motion-craft
description: How to plan, edit and check a video, animation or animated page so that it does not look like the usual generic one.
when: video, animat, film, trailer, teaser, promo, motion, montage, reel, cinematic, intro, storyboard
---
The default result looks like every other one: each shot 2 to 3 seconds, the camera always slowly pushing in, everything fading up from below with the same easing, glow and gradients everywhere. Do not make that one.

Before building
1. Say the one feeling and the one thing to remember, in a sentence each.
2. Pick one strong idea for how THIS piece moves, taken from its subject (a chat app: things pass from hand to hand; a racing game: everything arrives early). Every choice follows from it.
3. If there is a reference, measure it with "video pace FILE" and look at it with "video watch FILE". Copy its reasons, not its pictures.
4. Write a shot list as a table: seconds, what is seen, what moves, camera, how it cuts to the next, sound. Read down each column. If one word repeats three times in a row, change it.

Rhythm
- Shot lengths must differ on purpose: groups of short ones, then one that stays. A steady length is the first thing that feels generic.
- Change what happens on the beat: a cut, a hit, a word, or nothing at all. Leave some beats empty. Land the big hit exactly on the beat, not a few frames off.
- Put stillness before the biggest moment. Loud works only next to quiet.

Camera
- Still is the normal state. The camera moves only for a reason: to reveal, to follow, to connect two things. Otherwise the subject moves and the camera stays.
- Never the same move in two shots in a row. No slow push-in as filler.

Movement
- Heavy things start slowly and stop late, light things snap. Pick the easing for each object, not one for all.
- One thing leads and the rest answers a little later. At most about a third of the screen moves at once.
- Match across cuts: the same place, shape, direction or movement carries over. Use fades rarely.

Words and look
- Few words, large, long enough to read twice. Real content, never placeholder text.
- Two typefaces at most, one accent color. No effect without a job.

Making it
- An animated page (HTML, CSS, canvas, SVG, GSAP, three.js) becomes a video with "page film". Look at moments first with "page look".
- Real time is not needed: every frame is drawn exactly, so use Date, performance.now, requestAnimationFrame or CSS as usual, or define window.seek(seconds).

Before you say it is done
- Look at at least 8 moments, and at the frames right before and after each cut.
- Run "video pace" on the result. When it says the shots are alike, change the edit, not the numbers.
- Name the three places that would look the same in anybody else's video, and change them.
