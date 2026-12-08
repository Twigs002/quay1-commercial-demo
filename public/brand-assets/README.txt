Quay 1 Commercial video brander, brand assets
=============================================

These are the REAL brand assets, from the "Flow - Listing Video" email thread
(Siya, marketing), not placeholders. The tool overlays and bookends a broker's
clip with them. Any file that is missing is simply skipped.

  watermark.png   The Quay 1 tag, placed bottom right over the whole clip.
                  This is "quay 1 tag.png" from the email (417 x 237, transparent).
  outro.mp4       The Quay 1 "blue end screen" played after the clip, as a 3
                  second 1920 x 1080 card. Built from "blue end screen.png".
  intro.mp4       A 3 second opening card: the Quay 1 logo and signal flags on
                  the same brand blue as the end screen, with the "Navigating
                  Success" tagline removed so it reads as an opener and stays
                  distinct from the outro. Built from "blue end screen.png". If
                  marketing makes a purpose designed intro card, drop it in here
                  as intro.mp4 (1920 x 1080, 30 fps, 2 to 4 seconds, with a
                  silent stereo audio track so the joins stay clean).

The watermark size is set a bit smaller per Marthinus (config/video.ts,
VIDEO.WATERMARK_WIDTH_PCT = 0.14). Change that value to resize it.

To rebuild the intro and outro from a logo or card PNG at any time:
  npm run make:video-assets -- --logo <path-to-card.png>

Recommended specs if you replace these by hand:
  intro.mp4 / outro.mp4 : 1920 x 1080, 30 fps, 2 to 4 seconds, include a silent
                          stereo audio track so segments concatenate cleanly.
  watermark.png         : transparent PNG, about 300 to 420 px wide, no built in
                          margin (the tool positions it with its own padding).
