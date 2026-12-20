# Forma Signal Studio

Forma shows how your eyebrows, eyes and jaw move during interview practice. Start with the simulated demo or choose **Start camera** to track one face. Camera mode requests video only. Frames stay in your browser and the app does not save them.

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

## Camera mode

Use localhost or HTTPS and allow camera access when prompted. The first start loads MediaPipe from the local server. **Stop camera** releases the stream and returns to the demo. If permission is denied, the demo stays available. Change the camera permission in your browser's site settings to retry.

The live mesh shows 478 landmarks. The three charts show inner brow raise, average left and right eye closure, and jaw opening. These are model scores scaled to 0–100. Missing faces leave gaps. The readings cannot establish honesty or intent.

The demo uses a rotating 468-point reference mesh and independently simulated signals. Pitch and audio level are available only in the demo. The app never requests microphone access.

## Browser checks

In a Python virtual environment with Playwright and Chromium installed, run
`python tests/camera.py` from the repository root. The test uses a synthetic camera with no face. For the detection check, run `python tests/camera.py path/to/face.y4m` with a YUV4MPEG2 video showing one face. Both runs check demo playback, camera shutdown, permission denial and mobile layout.

## Bundled files

The app uses [MediaPipe Tasks Vision 0.10.14](https://www.npmjs.com/package/@mediapipe/tasks-vision/v/0.10.14), the [Face Landmarker float16 model](https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task) and the [canonical face mesh](https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/modules/face_geometry/data/canonical_face_model.obj). See the [MediaPipe license](LICENSE-mediapipe).
