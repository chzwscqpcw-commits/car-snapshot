/**
 * Make a short sample of every British female Chirp 3: HD voice, to choose one.
 *
 *   SOCIAL_VOICE_API_KEY=... npm run voices   (writes to /tmp/voice-samples)
 *
 * Then set SOCIAL_VOICE_NAME to the one you like, e.g. en-GB-Chirp3-HD-Aoede.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const NAMES = ["Achernar", "Aoede", "Autonoe", "Callirrhoe", "Despina", "Erinome", "Gacrux", "Kore", "Laomedeia", "Leda", "Pulcherrima", "Sulafat", "Vindemiatrix", "Zephyr"];
const TEXT = "Type any UK number plate. You get the M O T status, and when it runs out. It's free, and there's no sign-up.";

async function main(): Promise<void> {
  const key = process.env.SOCIAL_VOICE_API_KEY;
  if (!key) throw new Error("SOCIAL_VOICE_API_KEY is not set");
  const dir = process.argv[2] || "/tmp/voice-samples";
  mkdirSync(dir, { recursive: true });
  for (const n of NAMES) {
    const res = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        input: { text: TEXT },
        voice: { languageCode: "en-GB", name: `en-GB-Chirp3-HD-${n}` },
        audioConfig: { audioEncoding: "MP3", speakingRate: Number(process.env.SOCIAL_VOICE_RATE) || 1.08 },
      }),
    });
    if (!res.ok) {
      console.log(`  ${n}: the voice service answered ${res.status}`);
      continue;
    }
    const { audioContent } = (await res.json()) as { audioContent?: string };
    if (audioContent) writeFileSync(path.join(dir, `${n}.mp3`), Buffer.from(audioContent, "base64"));
    console.log(`  ${n}`);
  }
  console.log(`Done → ${dir}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : "failed");
  process.exit(1);
});
