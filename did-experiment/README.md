# did-experiment

Early prototype from the first weeks of PrepWise, kept for reference. **Not part of the shipped app** (that lives in [`../frontend`](../frontend)).

It tested whether a [D-ID](https://www.d-id.com/) streaming agent could be the interviewer: a WebRTC video stream of the avatar, browser speech recognition for the candidate, and a LangChain + OpenAI chat loop deciding what the avatar says next. Latency and lip-sync control pushed the real product to Simli + Cartesia instead.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000, click the settings icon, and paste your own **D-ID API key**, **D-ID agent ID** and **OpenAI API key**. Nothing is stored; keys live only in the page's state and are sent to this app's own API routes, which forward them to D-ID / OpenAI.
