<a href="https://github.com/VAIBHAVIIIIIII"><img src="sketch.svg" width="100%" alt="JollyRx — who can see the supplier? Back to Vaibhavi’s sketchbook"/></a>

## JollyRx

A standalone, fictional preview of the Plant Vault and RFQ flow. The hero takes inspiration from the [Tidy motion concept on Pinterest](https://in.pinterest.com/pin/893331276103132840/) credited to @skvortsov.design. The ribbon is built with CSS transforms. It honors the browser's reduced-motion preference.

## Try it

Run `python -m http.server 8000` from this folder and open `http://localhost:8000`.

- **Plant Vault** shows the three fictional seed plants. Search, filter by certification, or add and edit a fictional plant.
- **Masked Catalog** shows the Node ID, dosage form, certification, and MOQ. Request a quote with a demo name and an `@example.com` email.
- **RFQ Inbox** shows the saved quote under the same Node ID. New inquiries can be marked reviewed.

The app saves changes in the current browser. It uses no external database, web analytics, or user accounts. All fixtures are fictional and visible in the application source. Use fictional details throughout. Hosting this demo does not connect to Zoho. The separate JollyRx Zoho starter contains the Creator forms, Deluge setup, and Commerce theme integration for the original assignment.

## Deploy

This directory is a static site. Deploy it using Vercel's **Other** framework preset with no build command and `.` as the output directory. Only `index.html`, `style.css`, `app.js`, `fixtures.js`, and `vercel.json` are required on the host.
