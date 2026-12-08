QUAY 1 COMMERCIAL - BRAND VIDEO ASSETS
======================================

This folder holds three assets the in-browser video brander overlays onto a
broker's clip:

  intro.mp4      a short opener played before the footage
  outro.mp4      a short closer played after the footage
  watermark.png  a corner tag kept on screen through the clip

WHAT IS HERE NOW
----------------
The files currently shipped are PALETTE PLACEHOLDERS. They use the Quay 1
Commercial colours and carry TEXT only. They contain no Quay 1 logo artwork.
They exist so the tool can be tested end to end before the real brand assets
land. The tool skips any of these files that are missing, so you can remove one
and the brander simply leaves it out.

HOW TO USE THE REAL BRAND
-------------------------
Two options.

1. Drop in your own files. Replace these by hand:
     - put the real Quay 1 tag in watermark.png
     - put the blue end screen in outro.mp4 (and an opener in intro.mp4)
   Keep the same file names.

2. Or generate intro and outro from a single logo PNG:
     npm run make:video-assets -- --logo /path/to/quay1-logo.png
   That builds intro.mp4 and outro.mp4 as the logo centred on the brand Navy
   background, and copies the logo into watermark.png.

RECOMMENDED SPECS
-----------------
  intro.mp4 / outro.mp4
     1920x1080, 30fps, 2 to 4 seconds
     include a silent audio track so the brander can join audio cleanly
     H.264 video (yuv420p), AAC audio, faststart

  watermark.png
     transparent PNG, about 300px wide
     no built in margin (the tool positions it)

Brand colours: Blue #3D5BA6, Yellow #FDC503, Navy #1B2A4A, Light Blue #98C5ED,
Red #D20A03.
