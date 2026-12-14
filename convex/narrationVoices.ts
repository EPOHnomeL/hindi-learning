// The narrators a learner can choose between, per Edition language. (Plain
// module, no Convex functions registered here, so the reader, the server and the
// operator CLI can all import the one list.)
//
// Kokoro voices (Kokoro-82M, Apache 2.0) unless their language note says
// otherwise, rendered on the operator's own
// machine by `scripts/narrate.ts` and uploaded, never synthesized on demand. The
// ids are Kokoro's own, because that is what the render tool is asked for by name.
// Kokoro's second letter is the voice's sex (`m` or `f`), which is how the reader
// labels them "male" and "female".
//
// English chosen by the repo owner on 2026-11-24, replacing the ElevenLabs pilot's
// single voice. Hindi (hm_omega, hf_alpha) chosen by the owner on 2026-11-27 from
// samples of prophetic-school lesson 1 (docs/narration-tts-by-language.html).
// Spanish chosen by the owner on 2026-12-01, cast by accent rather than sex: the
// Spanish translator heard em_alex as Latin American and em_santa as Spain or
// Argentina (blind test of the same samples). Latin America is first, so it is the
// default. French chosen by the owner on 2026-12-02: Kokoro ff_siwis, female, the
// only French voice Kokoro has, so a French learner gets no voice choice (the
// reader hides the picker for a one-voice cast). Afrikaans chosen by the owner on
// 2026-12-03 after hearing it in the Afrikaans ad: Microsoft Edge's neural
// af-ZA-WillemNeural (male), the first voice that is not Kokoro, which has no
// Afrikaans. Its id is Edge's own, rendered by edge-tts (`read_aloud.py`).
// English moved off Kokoro on 2026-12-07 (the owner's instruction, after hearing
// prophetic-school lesson 1 in both): Edge's en-US-AndrewMultilingualNeural (male)
// and en-US-AvaMultilingualNeural (female) replace am_michael and bf_emma, rendered
// by `.narration/render_edge.py`. Urdu added on 2026-12-14 (the owner asked for
// it "as for Afrikaans and English"): Edge's Pakistani pair, ur-PK-AsadNeural
// (male, default) and ur-PK-UzmaNeural (female), Pakistan being where most Urdu
// readers are; Edge also has ur-IN-SalmanNeural and ur-IN-GulNeural. A language with no entry is not narrated. The FIRST entry is what a learner hears before they have picked.
export const NARRATION_VOICES_BY_LANG: Readonly<Record<string, readonly string[]>> = {
  en: ["en-US-AndrewMultilingualNeural", "en-US-AvaMultilingualNeural"],
  hi: ["hm_omega", "hf_alpha"],
  es: ["em_alex", "em_santa"],
  fr: ["ff_siwis"],
  af: ["af-ZA-WillemNeural"],
  ur: ["ur-PK-AsadNeural", "ur-PK-UzmaNeural"],
};

// A cast whose voices differ by accent, not sex, is labelled by region. The value
// is the reader's message key (messages/*.json, namespace Artifact). A voice not
// listed here is labelled male or female from its Kokoro id.
// An Edge id does not carry the voice's sex the way a Kokoro id does, so each Edge
// voice in a cast says it here (from `edge-tts --list-voices`).
export const NARRATION_VOICE_SEX: Readonly<Record<string, "m" | "f">> = {
  "en-US-AndrewMultilingualNeural": "m",
  "en-US-AvaMultilingualNeural": "f",
  "af-ZA-WillemNeural": "m",
  "ur-PK-AsadNeural": "m",
  "ur-PK-UzmaNeural": "f",
};

export const NARRATION_VOICE_REGION: Readonly<Record<string, "narrationVoiceLatinAmerica" | "narrationVoiceSpain">> = {
  em_alex: "narrationVoiceLatinAmerica",
  em_santa: "narrationVoiceSpain",
};

// The source (English) Edition's voices, which every caller used before Hindi.
export const NARRATION_VOICES = ["en-US-AndrewMultilingualNeural", "en-US-AvaMultilingualNeural"] as const;

export function narrationVoices(lang: string): readonly string[] {
  return NARRATION_VOICES_BY_LANG[lang] ?? [];
}

// Part of every recording's identity in `lessonAudio`, beside the voice: a later
// model would be a different recording of the same lesson, not the same one.
export const NARRATION_MODEL = "kokoro-v1.0";

// The model a voice is rendered by. An Edge neural voice ("...Neural") is Edge's;
// every other voice is Kokoro's, so every Kokoro recording already made keeps
// its model and stays current.
export const EDGE_MODEL = "edge-tts";

export function narrationModel(voiceId: string): string {
  return voiceId.endsWith("Neural") ? EDGE_MODEL : NARRATION_MODEL;
}

export function isNarrationVoice(v: string | undefined | null, lang = "en"): v is string {
  return narrationVoices(lang).includes(v ?? "");
}
