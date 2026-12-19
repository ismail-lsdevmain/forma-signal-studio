# Forma Signal Studio

Forma is a browser dashboard for exploring voice and facial movement during interview practice. This first public preview is adapted from a larger prototype. It runs on simulated data, so you can try the layout without granting camera or microphone access.

![Forma showing a rotating face mesh and ten seconds of simulated readings](dashboard.png)

## Run the preview

From a terminal with Git and Python 3 installed, run

```sh
git clone https://github.com/ismail-lsdevmain/forma-signal-studio.git
cd forma-signal-studio
python3 -m http.server 8765 --bind 127.0.0.1
```

Open [localhost:8765](http://localhost:8765). On Windows, use `py` in place of `python3`.

Pause the demo to inspect the last ten seconds. Restart restores the original data window and keeps the current pause setting. If your device requests reduced motion, the demo starts paused.

## What the charts show

[studio.js](studio.js) generates four sample traces and an audio level every 100 ms. It keeps only the most recent ten seconds in memory. The face rotates independently of the graphs. Its 468 vertices come from the [MediaPipe canonical face mesh](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/modules/face_geometry/data/canonical_face_model.obj), included as `face.obj` under the [Apache 2.0 license](LICENSE-mediapipe).

The next step for this preview is connecting the mesh to live webcam landmarks.
