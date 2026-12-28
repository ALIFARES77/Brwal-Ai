# Brawl AI — Final Project Plan

## Product goal
An Arabic Android companion for Brawl Stars that can analyze the game screen, identify the current mode/map and visible brawlers, and recommend a strong pick with a short explanation.

## User experience
1. The user opens Brawl AI and grants Android screen-capture permission.
2. The user starts the floating assistant before opening Brawl Stars.
3. The app captures frames only while the user has enabled the assistant.
4. Frames are sent securely to the Brawl AI backend over HTTPS for visual analysis.
5. The backend returns structured results: mode, map, detected brawlers, recommended pick, confidence, and reasoning.
6. A movable overlay displays the recommendation. The user can pause or stop capture at any time.

## Planned modules
- Android screen-capture consent and MediaProjection lifecycle.
- Foreground capture service with explicit start/stop controls.
- Floating overlay with Arabic right-to-left UI.
- Backend client with timeouts, error handling, and no embedded API secrets.
- Vision-analysis endpoint and structured response validation.
- Brawler/map recommendation engine.
- Settings for capture frequency, network use, and privacy.

## Delivery stages
1. Android permissions, foreground service, and overlay foundation.
2. Screen capture with user consent and local preview/testing.
3. Backend vision endpoint and secure request flow.
4. Map/mode/brawler recognition and recommendation logic.
5. Overlay presentation, confidence indicators, and failure states.
6. Real-device testing and APK release through GitHub Actions.

## Privacy and safety
- Screen capture starts only after Android's system consent.
- Provide a persistent notification and a clear stop control.
- Do not store or log raw screenshots or credentials by default.
- Keep API credentials on the backend; never place them in the APK or source repository.
- Treat recognition as an estimate and show uncertainty when confidence is low.

## Important implementation note
The first release will be built and tested incrementally. Full automatic recognition depends on the quality of real gameplay screenshots and the selected vision service; it must not be represented as complete until verified on-device.
