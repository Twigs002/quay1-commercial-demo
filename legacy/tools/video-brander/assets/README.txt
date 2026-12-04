Quay 1 Video Brander - brand assets
===================================

Drop the three brand files below into THIS folder. The brand.sh script picks
them up automatically by name. Any file that is missing is simply skipped, so
you can start with just a watermark and add the intro/outro later.

  intro.mp4       Quay 1 ("Key One") opening sting played before the clip.
  outro.mp4       Quay 1 closing card played after the clip.
  watermark.png   Corner logo overlaid bottom-right throughout the main clip.

Recommended specs
-----------------
  intro.mp4 / outro.mp4
    - Resolution : 1920 x 1080 (Full HD, landscape)
    - Frame rate : 30 fps
    - Audio      : include an audio track (even silent) so segments concat
                   cleanly; stereo is ideal
    - Length     : 2-4 seconds each is plenty
    NOTE: the script re-encodes and normalises everything to 1920x1080 @ 30fps,
          so clips that differ slightly will still work - these specs just give
          the best-looking result.

  watermark.png
    - Format     : PNG with a transparent background (alpha channel)
    - Width      : ~300 px wide (height scales to keep the logo's aspect ratio)
    - Placement  : the script positions it bottom-right with ~24 px padding,
                   so leave no built-in margin inside the PNG itself

File names are case-sensitive and must match exactly: intro.mp4, outro.mp4,
watermark.png.
