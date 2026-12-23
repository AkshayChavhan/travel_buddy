"use client";

import Link from "next/link";
import { ChevronRight, Volume2 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { updateSetting, useSettings } from "@/lib/db/hooks";
import { CATEGORIES } from "@/lib/domain/place";
import { voiceFor } from "@/lib/domain/settings";
import { LANGUAGES, languageByCode } from "@/lib/i18n/languages";
import { getSpeaker, useVoices } from "@/lib/voice/speaker";

const SAMPLE = "On your left, 5 kilometres: Karla Caves. India's largest ancient Buddhist chaitya hall.";

export default function SettingsPage() {
  const { settings } = useSettings();
  const lang = languageByCode(settings.language);
  const voices = useVoices(lang.speechLang);
  // Base UI's SelectValue renders the label from `items`, not from the chosen SelectItem.
  const languageItems = Object.fromEntries(LANGUAGES.map((l) => [l.code, `${l.nativeLabel} · ${l.label}`]));
  const voiceItems = { __default: "System default", ...Object.fromEntries(voices.map((v) => [v.voiceURI, v.name])) };

  const testVoice = () => {
    getSpeaker()?.speak(SAMPLE, { lang: lang.speechLang, voiceURI: voiceFor(settings, settings.language), rate: settings.rate });
  };

  return (
    <main className="flex flex-1 flex-col gap-6 pb-6">
      <PageHeader title="Settings" subtitle="How the guide speaks and what it announces." />

      <Section title="Voice">
        <Row label="Language" htmlFor="language">
          <Select items={languageItems} value={settings.language} onValueChange={(v) => v && updateSetting("language", v)}>
            <SelectTrigger id="language" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LANGUAGES.map((l) => (
                <SelectItem key={l.code} value={l.code}>
                  {l.nativeLabel} · {l.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Row>
        <Row label={`Voice for ${lang.label}`} htmlFor="voice" hint={voices.length === 0 ? "No installed voice for this language; the system default will be used." : "Each language keeps its own voice."}>
          <Select items={voiceItems} value={settings.voiceByLang[settings.language] ?? "__default"} onValueChange={(v) => updateSetting("voiceByLang", { ...settings.voiceByLang, [settings.language]: v === "__default" || !v ? null : v })}>
            <SelectTrigger id="voice" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__default">System default</SelectItem>
              {voices.map((v) => (
                <SelectItem key={v.voiceURI} value={v.voiceURI}>
                  {v.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Row>
        <Row label={`Speed · ${settings.rate.toFixed(1)}×`} htmlFor="rate" stacked>
          <Slider
            id="rate"
            min={0.7}
            max={1.5}
            step={0.1}
            value={settings.rate}
            onValueChange={(v) => updateSetting("rate", Array.isArray(v) ? v[0] : v)}
            aria-label="Speech speed"
          />
        </Row>
        <Button variant="outline" size="lg" onClick={testVoice} className="self-start">
          <Volume2 aria-hidden /> Test voice
        </Button>
      </Section>

      <Section title="What to say">
        <Row label="Detail" stacked>
          <RadioGroup value={settings.verbosity} onValueChange={(v) => updateSetting("verbosity", v as "brief" | "detailed")} className="flex gap-6">
            <RadioChoice value="brief" label="Brief" hint="One line while driving" />
            <RadioChoice value="detailed" label="Detailed" hint="A few sentences" />
          </RadioGroup>
        </Row>
        <Row label="When paused" stacked>
          <RadioGroup value={settings.onPause} onValueChange={(v) => updateSetting("onPause", v as "hold" | "drop")} className="flex gap-6">
            <RadioChoice value="hold" label="Hold" hint="Offer missed places on resume" />
            <RadioChoice value="drop" label="Drop" hint="Forget them" />
          </RadioGroup>
        </Row>
        <Row label="Mute" htmlFor="muted" hint="Announcements still show on screen.">
          <Switch id="muted" checked={settings.muted} onCheckedChange={(c) => updateSetting("muted", c)} />
        </Row>
      </Section>

      <Section title="Driving">
        <Row label={`Look ahead · ${settings.lookaheadKm} km`} htmlFor="lookahead" stacked hint="How far ahead places are announced at highway speed.">
          <Slider
            id="lookahead"
            min={3}
            max={10}
            step={1}
            value={settings.lookaheadKm}
            onValueChange={(v) => updateSetting("lookaheadKm", Array.isArray(v) ? v[0] : v)}
            aria-label="Lookahead distance"
          />
        </Row>
        <Row label="Units" stacked>
          <RadioGroup value={settings.units} onValueChange={(v) => updateSetting("units", v as "metric" | "imperial")} className="flex gap-6">
            <RadioChoice value="metric" label="Kilometres" />
            <RadioChoice value="imperial" label="Miles" />
          </RadioGroup>
        </Row>
      </Section>

      <Section title="Announce only these kinds of places" hint="Leave all unticked to announce everything.">
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          {CATEGORIES.map((c) => {
            const on = settings.categories.includes(c);
            return (
              <Label key={c} className="flex min-h-11 items-center gap-3 capitalize">
                <Checkbox
                  checked={on}
                  onCheckedChange={(checked) =>
                    updateSetting("categories", checked ? [...settings.categories, c] : settings.categories.filter((x) => x !== c))
                  }
                />
                {c}
              </Label>
            );
          })}
        </div>
      </Section>

      <Section title="Account">
        <Link href="/account" className="flex min-h-12 items-center justify-between rounded-lg bg-secondary px-3 text-base">
          Trial, subscription and sign-in <ChevronRight aria-hidden className="size-5 text-muted-foreground" />
        </Link>
      </Section>
    </main>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 px-4">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      </div>
      {children}
      <Separator />
    </section>
  );
}

function Row({ label, htmlFor, hint, stacked, children }: { label: string; htmlFor?: string; hint?: string; stacked?: boolean; children: React.ReactNode }) {
  return (
    <div className={stacked ? "flex flex-col gap-3" : "flex min-h-11 items-center justify-between gap-4"}>
      <div className="flex flex-col">
        <Label htmlFor={htmlFor}>{label}</Label>
        {hint ? <span className="text-sm text-muted-foreground">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}

function RadioChoice({ value, label, hint }: { value: string; label: string; hint?: string }) {
  return (
    <Label className="flex min-h-11 items-start gap-3">
      <RadioGroupItem value={value} className="mt-1" />
      <span className="flex flex-col">
        <span>{label}</span>
        {hint ? <span className="text-sm font-normal text-muted-foreground">{hint}</span> : null}
      </span>
    </Label>
  );
}
