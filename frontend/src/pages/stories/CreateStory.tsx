import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Film,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import { Button, Card, MascotBubble, Pill, SectionHeading, TrustBadge } from "../../components/ui";
import { Mascot } from "../../components/Mascot";
import { useApp } from "../../lib/store";
import { CHILDREN, STORY_TEMPLATES, type StoryTemplate } from "../../mock/data";
import { ACCENT_BG_50, ACCENT_TEXT_600 } from "../../lib/accent";
import { SCENARIO_ICON } from "../../lib/icons";
import {
  BYTEDANCE_I2V_MODEL,
  BYTEDANCE_T2V_MODEL,
  createFaceSwapJob,
  createVideoStoryJob,
  listBackendAssets,
  resolveMediaUrl,
  uploadChildPhoto,
  type BackendAssetsResponse,
  type VideoAspectRatio,
  type VideoGeneratePayload,
  type VideoModel,
  type VideoResolution,
} from "../../lib/storyApi";
import {
  FACE_SWAP_PRESETS,
  findFaceSwapPreset,
  SIMULATED_SWAP_DURATION_MS,
  type FaceSwapPreset,
} from "../../lib/faceSwapPresets";

type GeneratorMode = "video" | "swap";

const ASPECT_RATIOS: VideoAspectRatio[] = ["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"];
const RESOLUTIONS: VideoResolution[] = ["480p", "720p", "1080p"];
const DURATIONS: (5 | 10)[] = [5, 10];

function buildSocialStoryPrompt(
  template: StoryTemplate,
  childName: string,
  age: number,
  sensory: string[]
): string {
  const sensoryCue =
    sensory.length > 0
      ? `Gentle sensory-friendly atmosphere (${sensory.join(", ").toLowerCase()}).`
      : "Warm, calm, sensory-friendly lighting and steady pacing.";
  const scenarioBeats: Record<string, string> = {
    birthday: `A warm, calm social story video starring ${childName}, a ${age}-year-old child, arriving at a cozy family birthday party, waving hello to smiling friends, watching birthday candles softly glow, and happily saying thank you.`,
    classroom: `A gentle, predictable social story video of ${childName}, age ${age}, walking into a sunlit classroom, finding their desk, sitting calmly, raising a hand politely to answer, and receiving an encouraging smile from the teacher.`,
    doctor: `A reassuring social story video showing ${childName}, age ${age}, sitting peacefully in a bright pediatric clinic waiting room, meeting a kind smiling doctor, calmly letting the doctor listen with a stethoscope, and getting a sticker at the end.`,
    transport: `A calm social story video following ${childName}, age ${age}, waiting safely at a school bus stop, boarding the bus step by step, fastening the seatbelt in a window seat, and stepping off calmly at the right stop.`,
    playground: `A cheerful, gentle social story video of ${childName}, age ${age}, at a sunny neighborhood playground, patiently waiting in line for the swing, taking turns with a friend, and sharing a happy high-five.`,
    grocery: `A predictable social story video of ${childName}, age ${age}, walking alongside a parent through a calm, brightly lit grocery store aisle, choosing fruit for the basket, waiting calmly at checkout, and smiling on the way out.`,
  };

  const base =
    scenarioBeats[template.scenario] ??
    `A gentle, reassuring social story video for ${childName}, age ${age}, practicing ${template.title.toLowerCase()}: ${template.description}`;
  return `${base} ${sensoryCue} Soft storybook realism, clear expressive faces, slow smooth camera motion, no sudden flashes or startling visuals.`;
}

export default function CreateStory() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { activeChildId, backendHealth, backendUrl, addStory, childrenList } = useApp();
  const child = childrenList.find((c) => c.id === activeChildId) ?? childrenList[0] ?? CHILDREN[0];

  const initialMode: GeneratorMode = searchParams.get("mode") === "swap" ? "swap" : "video";
  const initialTargetVideo = searchParams.get("targetVideo") ?? "";
  const initialPreset = findFaceSwapPreset(initialTargetVideo) ?? FACE_SWAP_PRESETS[0];

  const [mode, setMode] = useState<GeneratorMode>(initialMode);
  const [templateId, setTemplateId] = useState<string>(STORY_TEMPLATES[0].id);
  const [title, setTitle] = useState<string>(`${child.name}'s ${STORY_TEMPLATES[0].title}`);
  const [skillArea, setSkillArea] = useState<string>(STORY_TEMPLATES[0].skillArea);
  const [prompt, setPrompt] = useState<string>(() =>
    buildSocialStoryPrompt(STORY_TEMPLATES[0], child.name, child.age, child.sensoryPreferences)
  );

  // ByteDance V1 Lite video generation fields
  const [model, setModel] = useState<VideoModel>(BYTEDANCE_T2V_MODEL);
  const [duration, setDuration] = useState<5 | 10>(5);
  const [resolution, setResolution] = useState<VideoResolution>("720p");
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>("16:9");
  const [imageUrl, setImageUrl] = useState<string>("");
  const [cameraFixed, setCameraFixed] = useState<boolean>(false);
  const [callbackUrl, setCallbackUrl] = useState<string>("");
  const [outputVideo, setOutputVideo] = useState<string>("");
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);

  // Face-swap fields
  const [photoConsentOverrides, setPhotoConsentOverrides] = useState<Record<string, boolean>>({});
  const photoConfirmed = photoConsentOverrides[child.id] ?? child.photoConsent;
  const setPhotoConfirmed = (next: boolean | ((prev: boolean) => boolean)) => {
    setPhotoConsentOverrides((prev) => {
      const current = prev[child.id] ?? child.photoConsent;
      return { ...prev, [child.id]: typeof next === "function" ? next(current) : next };
    });
  };
  const [sourceImage, setSourceImage] = useState<string>("");
  const [selectedPresetId, setSelectedPresetId] = useState<FaceSwapPreset["id"]>(initialPreset.id);
  const [swapTitle, setSwapTitle] = useState<string>(`${child.name}'s ${initialPreset.title}`);
  const [localPhotoPreview, setLocalPhotoPreview] = useState<string | null>(null);
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [backendAssets, setBackendAssets] = useState<BackendAssetsResponse | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (backendHealth.status !== "connected") return;
    const controller = new AbortController();
    listBackendAssets(backendUrl, controller.signal)
      .then((assets) => {
        if (!controller.signal.aborted && assets) {
          setBackendAssets(assets);
          const firstServerImg = assets.uploads?.[0] ?? assets.images?.[0];
          if (firstServerImg) {
            setSourceImage((prev) => prev || firstServerImg);
          }
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [backendHealth.status, backendUrl]);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const selectedPreset =
    FACE_SWAP_PRESETS.find((p) => p.id === selectedPresetId) ?? FACE_SWAP_PRESETS[0];

  const availableImages = useMemo(() => {
    const serverImages = [
      ...(backendAssets?.uploads ?? []),
      ...(backendAssets?.images ?? []),
    ];
    return Array.from(new Set<string>([...uploadedImages, ...serverImages]));
  }, [backendAssets, uploadedImages]);

  function selectSwapPreset(preset: FaceSwapPreset) {
    setSelectedPresetId(preset.id);
    setSwapTitle(`${child.name}'s ${preset.title}`);
    setError(null);
  }

  const selectedTemplate = STORY_TEMPLATES.find((t) => t.id === templateId);

  function selectTemplate(tpl: StoryTemplate) {
    setTemplateId(tpl.id);
    setTitle(`${child.name}'s ${tpl.title}`);
    setSkillArea(tpl.skillArea);
    setPrompt(buildSocialStoryPrompt(tpl, child.name, child.age, child.sensoryPreferences));
    setError(null);
  }

  function selectCustomTemplate() {
    setTemplateId("custom");
    setTitle(`${child.name}'s Custom Story`);
    setSkillArea("Social situations");
    setPrompt(
      `A calm, reassuring social story video starring ${child.name}, age ${child.age}. Describe the setting, gentle steps, and positive ending here.`
    );
    setError(null);
  }

  async function handlePhotoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setUploadNotice(null);
    setError(null);
    const previewUrl = URL.createObjectURL(file);
    setLocalPhotoPreview(previewUrl);
    try {
      const uploaded = await uploadChildPhoto(backendUrl, file);
      setSourceImage(uploaded.path);
      setUploadNotice(`Uploaded "${file.name}"`);
      setUploadedImages((prev) => [uploaded.path, ...prev.filter((p) => p !== uploaded.path)]);
    } catch {
      const localPath = `uploads/${file.name}`;
      setSourceImage(localPath);
      setUploadNotice(`Selected "${file.name}" for this session`);
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleGenerateVideo(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanPrompt = prompt.trim();
    if (!cleanPrompt) {
      setError("Please write a social story prompt before generating.");
      return;
    }

    const cleanOutput = outputVideo.trim();
    if (cleanOutput && !cleanOutput.endsWith(".mp4")) {
      setError("Custom output filename must end with .mp4");
      return;
    }

    const payload: VideoGeneratePayload = {
      model,
      prompt: cleanPrompt,
      duration,
      resolution,
      camera_fixed: cameraFixed,
    };

    if (model === BYTEDANCE_T2V_MODEL) {
      payload.aspect_ratio = aspectRatio;
    } else {
      const cleanImg = imageUrl.trim();
      if (!cleanImg) {
        setError("Please provide an opening image URL for Image-to-Video mode.");
        return;
      }
      if (!/^https?:\/\//i.test(cleanImg)) {
        setError("Opening image URL must start with http:// or https://");
        return;
      }
      payload.image_url = cleanImg;
    }

    const cleanCallback = callbackUrl.trim();
    if (cleanCallback) {
      if (!/^https?:\/\//i.test(cleanCallback)) {
        setError("Callback URL must start with http:// or https://");
        return;
      }
      payload.callback_url = cleanCallback;
    }
    if (cleanOutput) payload.output_video = cleanOutput;

    setSubmitting(true);
    try {
      const resp = await createVideoStoryJob(backendUrl, payload);
      const storyId = `video-${resp.job_id}`;
      addStory({
        id: storyId,
        backendJobId: resp.job_id,
        jobKind: "video",
        status: resp.status,
        model: resp.model,
        prompt: cleanPrompt,
        duration,
        aspectRatio: model === BYTEDANCE_T2V_MODEL ? aspectRatio : undefined,
        templateId: selectedTemplate?.id ?? "custom",
        childId: child.id,
        title: title.trim() || `${child.name}'s Social Story`,
        skillArea,
        createdAt: resp.created_at.slice(0, 10),
        favorite: false,
        accent: selectedTemplate?.accent ?? "coral",
        thumbnail: selectedTemplate?.scenario ?? "birthday",
        isSample: false,
      });
      navigate(`/stories/generate/${encodeURIComponent(storyId)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit video generation job.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGenerateSwap(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!photoConfirmed) {
      setError("Please confirm photo consent before starting face-swap personalization.");
      return;
    }
    const cleanSource = sourceImage.trim();
    if (!cleanSource) {
      setError("Please choose or upload a photo before starting personalization.");
      return;
    }

    const now = Date.now();
    if (backendHealth.status === "connected") {
      setSubmitting(true);
      try {
        const resp = await createFaceSwapJob(backendUrl, {
          source_image: cleanSource,
          target_video: selectedPreset.targetVideo,
        });
        const storyId = `swap-${resp.job_id}`;
        addStory({
          id: storyId,
          backendJobId: resp.job_id,
          jobKind: "swap",
          status: resp.status,
          sourceImage: cleanSource,
          targetVideo: selectedPreset.targetVideo,
          outputVideo: null,
          duration: selectedPreset.duration,
          templateId: selectedPreset.id === "bday" ? "tpl-birthday" : "tpl-grocery",
          childId: child.id,
          title: swapTitle.trim() || `${child.name}'s ${selectedPreset.title}`,
          skillArea: selectedPreset.skillArea,
          createdAt: resp.created_at.slice(0, 10),
          favorite: false,
          accent: selectedPreset.accent,
          thumbnail: selectedPreset.scenario,
          isSample: false,
        });
        navigate(`/stories/generate/${encodeURIComponent(storyId)}`);
        return;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to submit face-swap job.");
        setSubmitting(false);
        return;
      }
    }

    const jobSuffix = `${selectedPreset.id}-${now.toString(36)}`;
    const storyId = `swap-${jobSuffix}`;

    addStory({
      id: storyId,
      backendJobId: jobSuffix,
      jobKind: "swap",
      status: "pending",
      sourceImage: cleanSource,
      targetVideo: selectedPreset.targetVideo,
      outputVideo: null,
      duration: selectedPreset.duration,
      templateId: selectedPreset.id === "bday" ? "tpl-birthday" : "tpl-grocery",
      childId: child.id,
      title: swapTitle.trim() || `${child.name}'s ${selectedPreset.title}`,
      skillArea: selectedPreset.skillArea,
      createdAt: new Date(now).toISOString().slice(0, 10),
      favorite: false,
      accent: selectedPreset.accent,
      thumbnail: selectedPreset.scenario,
      isSample: false,
      simulatedSwap: {
        presetId: selectedPreset.id,
        startedAt: now,
        durationMs: SIMULATED_SWAP_DURATION_MS,
        resultOutputVideo: selectedPreset.resultOutputPath,
        sourcePreviewPath: selectedPreset.previewPath,
        totalFrames: selectedPreset.totalFrames,
      },
    });
    navigate(`/stories/generate/${encodeURIComponent(storyId)}`);
  }

  return (
    <div data-accent="coral">
      <SectionHeading
        eyebrow="Social Story Generator"
        title="Create a personalized story"
        subtitle={`Generate a calm, custom social story video for ${child.name} or personalize an existing seed story with face swap.`}
      />

      {/* Generator mode selector */}
      <div className="grid sm:grid-cols-2 gap-3 mb-7">
        <button
          type="button"
          onClick={() => {
            setMode("video");
            setError(null);
          }}
          className={`text-left rounded-card border-2 p-4 transition-colors min-h-[76px] ${
            mode === "video"
              ? "border-coral-500 bg-coral-50/70"
              : "border-border bg-paper hover:bg-cream-100"
          }`}
        >
          <div className="flex items-center gap-2.5 mb-1">
            <Sparkles size={19} className={mode === "video" ? "text-coral-600" : "text-ink-faint"} />
            <span className="font-semibold text-ink">AI Social Story Video</span>
          </div>
          <p className="text-ink-soft text-sm m-0">
            Generate a brand-new social story scene from a scenario preset or custom prompt.
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setMode("swap");
            setError(null);
          }}
          className={`text-left rounded-card border-2 p-4 transition-colors min-h-[76px] ${
            mode === "swap"
              ? "border-coral-500 bg-coral-50/70"
              : "border-border bg-paper hover:bg-cream-100"
          }`}
        >
          <div className="flex items-center gap-2.5 mb-1">
            <Film size={19} className={mode === "swap" ? "text-coral-600" : "text-ink-faint"} />
            <span className="font-semibold text-ink">Face-Swap Personalization</span>
          </div>
          <p className="text-ink-soft text-sm m-0">
            Place {child.name}'s consented photo into a seed or generated story video.
          </p>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-coral-300 bg-coral-50 px-4 py-3.5 text-coral-700 text-sm flex items-start gap-2.5"
        >
          <AlertCircle size={18} className="shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold m-0">Could not start generation</p>
            <p className="m-0 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {mode === "video" ? (
        <form onSubmit={handleGenerateVideo} className="flex flex-col gap-7">
          {/* Step 1: Scenario templates */}
          <section>
            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
              <h2 className="text-base font-semibold text-ink m-0">1. Pick a scenario starter</h2>
              <button
                type="button"
                onClick={selectCustomTemplate}
                className={`min-h-[38px] px-3.5 rounded-pill text-xs font-semibold border-2 transition-colors ${
                  templateId === "custom"
                    ? "border-coral-500 bg-coral-50 text-coral-700"
                    : "border-border text-ink-soft hover:bg-cream-100"
                }`}
              >
                + Write completely custom story
              </button>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {STORY_TEMPLATES.map((t) => {
                const Icon = SCENARIO_ICON[t.scenario];
                const active = templateId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectTemplate(t)}
                    className="text-left"
                  >
                    <Card
                      className={`h-full transition-all ${
                        active ? "border-coral-500 ring-2 ring-coral-100" : "hover:border-coral-300"
                      }`}
                    >
                      <div className={`h-16 rounded-xl ${ACCENT_BG_50[t.accent]} flex items-center justify-center mb-3`}>
                        <Icon size={28} className={ACCENT_TEXT_600[t.accent]} />
                      </div>
                      <h3 className="font-semibold text-ink m-0 mb-1 text-[15px]">{t.title}</h3>
                      <p className="text-ink-soft text-sm m-0">{t.description}</p>
                    </Card>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 2: Prompt & details */}
          <section>
            <h2 className="text-base font-semibold text-ink mb-3">2. Customize the social story</h2>
            <Card className="flex flex-col gap-5">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="story-title" className="block text-sm font-semibold text-ink mb-1.5">
                    Story title
                  </label>
                  <input
                    id="story-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={`${child.name}'s Story`}
                    className="w-full rounded-xl border border-border bg-cream/40 px-3.5 py-2.5 text-sm text-ink outline-none focus:border-coral-500 focus:bg-paper"
                  />
                </div>
                <div>
                  <label htmlFor="skill-area" className="block text-sm font-semibold text-ink mb-1.5">
                    Skill area tag
                  </label>
                  <select
                    id="skill-area"
                    value={skillArea}
                    onChange={(e) => setSkillArea(e.target.value)}
                    className="w-full rounded-xl border border-border bg-cream/40 px-3.5 py-2.5 text-sm text-ink outline-none focus:border-coral-500 focus:bg-paper min-h-[44px]"
                  >
                    <option value="Social situations">Social situations</option>
                    <option value="Classroom routine">Classroom routine</option>
                    <option value="Medical visits">Medical visits</option>
                    <option value="Transitions">Transitions</option>
                    <option value="Community outings">Community outings</option>
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="story-prompt" className="text-sm font-semibold text-ink">
                    Story scene prompt
                  </label>
                  <span className="text-xs text-ink-faint">{prompt.length} / 10000</span>
                </div>
                <textarea
                  id="story-prompt"
                  rows={4}
                  maxLength={10000}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe the calm, predictable steps you want your child to see in this social story…"
                  className="w-full rounded-xl border border-border bg-cream/40 p-3.5 text-sm text-ink leading-relaxed outline-none focus:border-coral-500 focus:bg-paper resize-y"
                />
                <div className="flex items-center gap-3 mt-3">
                  <Mascot mood="happy" size={38} animate={false} />
                  <MascotBubble className="py-2.5 px-4 flex-1">
                    <span className="text-sm">
                      Tip: Mention calm lighting, clear steps, and a warm ending tailored to {child.name}'s sensory needs ({child.sensoryPreferences.join(", ")}).
                    </span>
                  </MascotBubble>
                </div>
              </div>
            </Card>
          </section>

          {/* Step 3: Video model & parameters */}
          <section>
            <h2 className="text-base font-semibold text-ink mb-3">3. Video style &amp; length</h2>
            <Card className="flex flex-col gap-5">
              <div>
                <p className="text-sm font-semibold text-ink m-0 mb-2">Generation mode</p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setModel(BYTEDANCE_T2V_MODEL);
                      setError(null);
                    }}
                    className={`text-left rounded-xl border-2 p-3.5 transition-colors ${
                      model === BYTEDANCE_T2V_MODEL
                        ? "border-coral-500 bg-coral-50"
                        : "border-border hover:bg-cream-100"
                    }`}
                  >
                    <p className="font-semibold text-sm text-ink m-0">Text to Video</p>
                    <p className="text-xs text-ink-soft m-0 mt-0.5">
                      Generate directly from your social story prompt.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setModel(BYTEDANCE_I2V_MODEL);
                      setError(null);
                    }}
                    className={`text-left rounded-xl border-2 p-3.5 transition-colors ${
                      model === BYTEDANCE_I2V_MODEL
                        ? "border-coral-500 bg-coral-50"
                        : "border-border hover:bg-cream-100"
                    }`}
                  >
                    <p className="font-semibold text-sm text-ink m-0">Image to Video</p>
                    <p className="text-xs text-ink-soft m-0 mt-0.5">
                      Animate an opening scene image URL using your prompt.
                    </p>
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-5">
                <div>
                  <p className="text-sm font-semibold text-ink m-0 mb-2">Duration</p>
                  <div className="flex gap-2 flex-wrap">
                    {DURATIONS.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setDuration(sec)}
                        className={`min-h-[42px] px-4 rounded-pill text-sm font-semibold border-2 transition-colors ${
                          duration === sec
                            ? "border-coral-500 bg-coral-50 text-coral-700"
                            : "border-border text-ink-soft hover:bg-cream-100"
                        }`}
                      >
                        {sec} seconds
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-semibold text-ink m-0 mb-2">Resolution</p>
                  <div className="flex gap-2 flex-wrap">
                    {RESOLUTIONS.map((res) => (
                      <button
                        key={res}
                        type="button"
                        onClick={() => setResolution(res)}
                        className={`min-h-[42px] px-4 rounded-pill text-sm font-semibold border-2 transition-colors ${
                          resolution === res
                            ? "border-coral-500 bg-coral-50 text-coral-700"
                            : "border-border text-ink-soft hover:bg-cream-100"
                        }`}
                      >
                        {res}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {model === BYTEDANCE_T2V_MODEL ? (
                <div>
                  <p className="text-sm font-semibold text-ink m-0 mb-2">Aspect ratio</p>
                  <div className="flex flex-wrap gap-2">
                    {ASPECT_RATIOS.map((ar) => (
                      <button
                        key={ar}
                        type="button"
                        onClick={() => setAspectRatio(ar)}
                        className={`min-h-[40px] px-3.5 rounded-pill text-xs font-semibold border-2 transition-colors ${
                          aspectRatio === ar
                            ? "border-coral-500 bg-coral-50 text-coral-700"
                            : "border-border text-ink-soft hover:bg-cream-100"
                        }`}
                      >
                        {ar}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label htmlFor="source-image-url" className="block text-sm font-semibold text-ink mb-1.5">
                    Opening image URL
                  </label>
                  <input
                    id="source-image-url"
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://example.com/opening-scene.jpg"
                    className="w-full rounded-xl border border-border bg-cream/40 px-3.5 py-2.5 text-sm text-ink outline-none focus:border-coral-500 focus:bg-paper"
                  />
                </div>
              )}

              <label className="inline-flex items-center gap-2.5 text-sm text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={cameraFixed}
                  onChange={(e) => setCameraFixed(e.target.checked)}
                  className="w-4 h-4 accent-coral-500"
                />
                Keep camera steady (reduces camera panning for sensory comfort)
              </label>

              {/* Advanced collapsible options */}
              <div className="border-t border-border pt-3">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((v) => !v)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft hover:text-ink"
                >
                  {showAdvanced ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                  Advanced options (output filename, webhook callback)
                </button>
                {showAdvanced && (
                  <div className="grid sm:grid-cols-2 gap-4 mt-3">
                    <div>
                      <label htmlFor="output-video" className="block text-xs font-semibold text-ink mb-1">
                        Output filename (.mp4)
                      </label>
                      <input
                        id="output-video"
                        type="text"
                        value={outputVideo}
                        onChange={(e) => setOutputVideo(e.target.value)}
                        placeholder="e.g. aarav_birthday.mp4"
                        className="w-full rounded-xl border border-border bg-cream/40 px-3 py-2 text-sm text-ink outline-none focus:border-coral-500 focus:bg-paper"
                      />
                    </div>
                    <div>
                      <label htmlFor="callback-url" className="block text-xs font-semibold text-ink mb-1">
                        Callback URL (optional)
                      </label>
                      <input
                        id="callback-url"
                        type="url"
                        value={callbackUrl}
                        onChange={(e) => setCallbackUrl(e.target.value)}
                        placeholder="https://api.umeed.app/videos/callback"
                        className="w-full rounded-xl border border-border bg-cream/40 px-3 py-2 text-sm text-ink outline-none focus:border-coral-500 focus:bg-paper"
                      />
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </section>

          <div className="flex items-center gap-3 flex-wrap">
            <Button size="lg" type="submit" disabled={submitting || !prompt.trim()}>
              {submitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Submitting story…
                </>
              ) : (
                <>
                  <Wand2 size={18} /> Generate social story
                </>
              )}
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleGenerateSwap} className="flex flex-col gap-7">
          {/* Face-swap Step 1: Child photo */}
          <section>
            <h2 className="text-base font-semibold text-ink mb-3">1. Select or upload {child.name}'s photo</h2>
            <Card className="flex flex-col gap-4">
              {child.photoConsent ? (
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-full bg-cream-200 flex items-center justify-center shrink-0">
                    <Camera size={22} className="text-ink-faint" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-ink m-0">{child.name}'s photo consent on file</p>
                    <p className="text-ink-faint text-sm m-0">Confirm consent before running personalization</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPhotoConfirmed((v) => !v)}
                    aria-label="Confirm photo consent"
                    className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      photoConfirmed ? "bg-coral-500 border-coral-500" : "border-border"
                    }`}
                  >
                    {photoConfirmed && <Check size={16} className="text-white" />}
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between flex-wrap gap-3 rounded-xl bg-yellow-50 border border-yellow-100 p-3.5">
                  <p className="text-ink-soft text-sm m-0">
                    No consented photo recorded for {child.name} yet.
                  </p>
                  <div className="flex items-center gap-2">
                    <Button type="button" variant="outline" onClick={() => navigate("/onboarding/consent")}>
                      Review consent
                    </Button>
                    <button
                      type="button"
                      onClick={() => setPhotoConfirmed(true)}
                      className="text-xs font-semibold text-coral-600 underline px-2"
                    >
                      Confirm for this session
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                {localPhotoPreview && (
                  <img
                    src={localPhotoPreview}
                    alt="Selected child photo preview"
                    className="w-11 h-11 rounded-full object-cover border-2 border-coral-500 shrink-0"
                  />
                )}
                <Button
                  type="button"
                  variant="secondary"
                  disabled={uploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploadingPhoto ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                  {uploadingPhoto ? "Uploading…" : "Upload a photo"}
                </Button>
                {uploadNotice && <span className="text-xs text-sage-600 font-medium">{uploadNotice}</span>}
              </div>

              <div>
                <p className="text-xs font-semibold text-ink-soft m-0 mb-2">Available photos</p>
                {availableImages.length === 0 ? (
                  <p className="text-xs text-ink-faint m-0">
                    No photos uploaded yet — click <strong>Upload a photo</strong> above to add {child.name}'s photo.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {availableImages.map((imgPath) => {
                      const thumbUrl = resolveMediaUrl(backendUrl, `/${imgPath.replace(/^\/+/, "")}`);
                      const label = imgPath.split("/").pop() ?? imgPath;
                      const active = sourceImage === imgPath;
                      return (
                        <button
                          key={imgPath}
                          type="button"
                          onClick={() => {
                            setSourceImage(imgPath);
                            setLocalPhotoPreview(null);
                          }}
                          className={`min-h-[42px] pl-1.5 pr-3.5 py-1 rounded-pill text-xs font-medium border-2 transition-colors inline-flex items-center gap-2 ${
                            active
                              ? "border-coral-500 bg-coral-50 text-coral-700"
                              : "border-border text-ink-soft hover:bg-cream-100"
                          }`}
                        >
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={label}
                              onError={(ev) => {
                                ev.currentTarget.style.display = "none";
                              }}
                              className="w-7 h-7 rounded-full object-cover bg-cream-200 shrink-0"
                            />
                          ) : null}
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <TrustBadge label="Photo processing stays private inside your configured backend pipeline" />
              </div>
            </Card>
          </section>

          {/* Face-swap Step 2: Target seed video (bday.mp4 or cc.mp4) */}
          <section>
            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
              <h2 className="text-base font-semibold text-ink m-0">2. Pick a story video to personalize</h2>
              <span className="text-xs text-ink-faint">Choose between bday.mp4 and cc.mp4</span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 mb-4">
              {FACE_SWAP_PRESETS.map((preset) => {
                const active = selectedPreset.id === preset.id;
                const previewUrl =
                  resolveMediaUrl(backendUrl, preset.previewPath) ?? preset.previewPath;
                return (
                  <div
                    key={preset.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => selectSwapPreset(preset)}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter" || ev.key === " ") {
                        ev.preventDefault();
                        selectSwapPreset(preset);
                      }
                    }}
                    className={`rounded-card border-2 bg-paper p-4 text-left transition-all cursor-pointer flex flex-col gap-3 ${
                      active
                        ? "border-coral-500 ring-2 ring-coral-100 bg-coral-50/30"
                        : "border-border hover:border-coral-300"
                    }`}
                  >
                    <div className="rounded-xl overflow-hidden bg-ink aspect-video relative flex items-center justify-center">
                      {backendAssets?.videos?.includes(preset.targetVideo) ? (
                        <video
                          src={previewUrl}
                          controls
                          muted
                          playsInline
                          preload="metadata"
                          onClick={() => selectSwapPreset(preset)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center text-white/80 px-4 text-center">
                          <Film size={28} className="mb-1.5 text-coral-300" />
                          <span className="text-xs font-medium">{preset.title} Template</span>
                          <span className="text-[11px] text-white/60 mt-0.5">{preset.targetVideo}</span>
                        </div>
                      )}
                      <span className="pointer-events-none absolute top-2.5 left-2.5 rounded-pill bg-black/65 text-white text-[11px] font-mono px-2.5 py-0.5">
                        {preset.filename}
                      </span>
                      <span className="pointer-events-none absolute top-2.5 right-2.5 rounded-pill bg-black/65 text-white text-[11px] font-medium px-2.5 py-0.5 inline-flex items-center gap-1">
                        <Clock size={11} /> {preset.duration}s
                      </span>
                    </div>

                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-ink text-base m-0 mb-1">
                          {preset.title}
                        </h3>
                        <p className="text-ink-soft text-sm m-0 leading-relaxed">
                          {preset.description}
                        </p>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                          active ? "bg-coral-500 border-coral-500" : "border-border"
                        }`}
                      >
                        {active && <Check size={14} className="text-white" />}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap mt-auto pt-1">
                      <Pill tone={active ? "accent" : "neutral"}>{preset.skillArea}</Pill>
                      <span className="text-[11px] text-ink-faint">
                        {active ? "Selected" : "Click to select"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <Card className="flex flex-col gap-4">
              <div>
                <label htmlFor="swap-title" className="block text-sm font-semibold text-ink mb-1.5">
                  Story title
                </label>
                <input
                  id="swap-title"
                  type="text"
                  value={swapTitle}
                  onChange={(e) => setSwapTitle(e.target.value)}
                  placeholder={`${child.name}'s ${selectedPreset.title}`}
                  className="w-full rounded-xl border border-border bg-cream/40 px-3.5 py-2.5 text-sm text-ink outline-none focus:border-coral-500 focus:bg-paper"
                />
              </div>
              <div className="flex items-center gap-3">
                <Mascot mood="happy" size={38} animate={false} />
                <MascotBubble className="py-2.5 px-4 flex-1">
                  <span className="text-sm">
                    Face-swap personalization for <strong>{selectedPreset.filename}</strong> takes about 5 minutes. You can watch live progress or explore other pages while it finishes in the background.
                  </span>
                </MascotBubble>
              </div>
            </Card>
          </section>

          <div className="flex items-center gap-3 flex-wrap">
            <Button size="lg" type="submit" disabled={!photoConfirmed || !sourceImage.trim()}>
              <Film size={18} /> Personalize "{selectedPreset.title}"
            </Button>
          </div>
        </form>
      )}

      <p className="flex items-center gap-2 text-ink-faint text-xs mt-5">
        <ShieldCheck size={14} className="text-trust-500" /> Generation jobs run asynchronously on your configured backend worker.
      </p>
    </div>
  );
}
