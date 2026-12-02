"use client";

import { useMemo, useRef, useState } from "react";
import { MapPin, ChevronRight } from "lucide-react";
import Button from "@/components/Button";
import CoverageRing from "./CoverageRing";
import {
  classifyPostcode,
  estimateGarageDensity,
  priceLabel,
  priceRangeFor,
  resolveRegion,
  savingSentence,
  savingsFor,
  type ServiceType,
  type VehicleCategory,
} from "@/lib/booking";

interface Props {
  initialPostcode: string;
  /** Empty when the visitor skipped the registration. */
  vrm: string;
  service: ServiceType;
  category: VehicleCategory;
  /** An empty postcode means "continue without one". */
  onContinue: (postcode: string) => void;
  onBack: () => void;
}

/**
 * Mid-sentence form of the service name. `serviceLabel` is title-cased for
 * standalone use ("Full service"), and lower-casing it wholesale would mangle
 * the acronym into "mot test".
 */
function servicePhrase(service: ServiceType): string {
  switch (service) {
    case "mot":
      return "MOT test";
    case "interim":
      return "interim service";
    case "full":
      return "full service";
    case "diagnostic":
      return "diagnostic check";
  }
}

export default function Step3Location({
  initialPostcode,
  vrm,
  service,
  category,
  onContinue,
  onBack,
}: Props) {
  const [postcode, setPostcode] = useState(initialPostcode);
  const [askedEmpty, setAskedEmpty] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const region = useMemo(() => resolveRegion(postcode), [postcode]);
  const garages = useMemo(() => estimateGarageDensity(postcode), [postcode]);
  const livePrice = useMemo(
    () => priceRangeFor(service, category, region),
    [service, category, region],
  );
  const saving = useMemo(
    () => savingsFor(service, category, region),
    [service, category, region],
  );

  // A fragment is not a location. `resolveRegion` happily prices off the 1-2
  // letter area prefix, which is why "SW" used to look fine here and then
  // break the BookMyGarage hand-off — see classifyPostcode().
  const pc = classifyPostcode(postcode);
  const postcodeValid = pc.usable;
  // Two different kinds of "not yet". Someone on "GU22" is one keystroke group
  // away and deserves different words to someone on "GU".
  const almostThere = pc.kind === "outcode";
  const postcodeIncomplete = pc.kind === "partial" || almostThere;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-white">
          {service === "mot" ? "What an MOT costs" : `Your estimated ${servicePhrase(service)} price`}
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          {service === "mot" ? "The fee is capped by law." : "Here\u2019s the typical range."} Add your
          postcode to take it to garages near you.
        </p>
      </div>

      {/*
        The estimate is shown BEFORE anything is asked for.

        This step used to open with an empty postcode box and no price at all —
        the range only appeared once a valid postcode had been typed. Users
        arrived here having just clicked a button that said "Compare prices",
        and were met with a form instead of an answer. It showed in the funnel:
        of the sessions arriving from the results-page MOT CTA, 36 reached this
        step in 9 days and 5 went on to Step 4 — a 14% pass rate, against 94%
        for the same step reached from /cheap-mot, where the visitor had already
        decided they were shopping. Leading with the number keeps the promise
        the CTA made, and makes the postcode an upgrade rather than a toll.
      */}
      <div className="rounded-xl border border-emerald-800/40 bg-gradient-to-br from-emerald-950/30 to-slate-900/40 p-4">
        <p className="text-xs uppercase font-semibold tracking-wider text-slate-400">
          {service === "mot"
            ? "Legal maximum"
            : postcodeValid
              ? `Typical near ${postcode}`
              : "Typical UK price"}
        </p>
        <p className="mt-1 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
          {priceLabel(service, livePrice)}
        </p>
        <p className="mt-1 text-xs text-slate-400">
          {postcodeValid ? (
            <>
              {region.label} &middot; ~{garages.label} BookMyGarage partner garages near you
            </>
          ) : (
            <>{service === "mot" ? "Cars and small vans (Class 4)" : "UK average"}</>
          )}
        </p>

        {/* Name the saving.
            The panel showed a range and left the reader to do the subtraction.
            The gap is what the page is actually selling, so it says the number.
            For the MOT that means naming the legal cap rather than treating it
            as merely an expensive garage — and adding the line that disarms the
            obvious worry, because a cheap test really is the same test. */}
        <div className="mt-3 border-t border-emerald-900/40 pt-2.5">
          <p className="text-xs leading-relaxed text-emerald-200/90">
            <span className="font-semibold">Worth comparing: </span>
            {savingSentence(saving)}
          </p>
          {saving.isLegalCap && (
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              Every MOT follows the same DVSA inspection and is logged to the same
              government database — a cheaper test is not a lighter one.
            </p>
          )}
        </div>
      </div>

      {/* Postcode, with its button directly underneath: this is the main way
          on. Continuing without one stays available as the quieter link. */}
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (postcodeValid) {
            onContinue(pc.normalised);
            return;
          }
          setAskedEmpty(true);
          inputRef.current?.focus();
        }}
      >
        <label htmlFor="postcode" className="block text-sm font-semibold text-white">
          Your postcode <span className="text-xs font-normal text-slate-500">(optional)</span>
        </label>
        <p id="postcode-why" className="mt-0.5 mb-2 text-xs text-slate-400">
          {vrm
            ? "With it, BookMyGarage opens on garage prices for your car near you."
            : "We'll pass it to BookMyGarage so you can find garages near you."}
        </p>
        <div className="relative">
          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-cyan-400" aria-hidden="true" />
          <input
            ref={inputRef}
            id="postcode"
            type="text"
            value={postcode}
            onChange={(e) => setPostcode(e.target.value.toUpperCase())}
            placeholder="e.g. SW1A 1AA"
            maxLength={8}
            className="w-full h-12 rounded-lg border border-cyan-700/60 bg-slate-900/80 pl-10 pr-4 font-mono text-base tracking-wider text-white placeholder:text-slate-600 placeholder:tracking-normal placeholder:text-sm focus:border-cyan-500/40 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            autoComplete="postal-code"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            inputMode="text"
            aria-describedby="postcode-why"
          />
        </div>
        {/* The live figure lives in the panel above, which updates as this field
            is typed — repeating it here would say the same thing twice. What
            does belong here is whether what they've typed is usable: an
            incomplete postcode can't be handed on, and being told beats finding
            out on BookMyGarage's site. Not a gate: the link below the button
            goes on without one. */}
        {postcodeIncomplete ? (
          <p className="mt-2 text-xs text-amber-300/90">
            {almostThere
              ? "Almost — add the last part too (e.g. GU22 7XX). BookMyGarage needs a full postcode; a district on its own comes back as invalid."
              : "That's not a complete postcode yet — the full thing (e.g. GU22 7XX) lets us hand it straight over."}
          </p>
        ) : (
          askedEmpty &&
          !postcodeValid && (
            <p role="alert" className="mt-2 text-xs text-amber-300/90">
              Enter your full postcode, or continue without one below.
            </p>
          )
        )}

        <Button type="submit" className="mt-3 w-full">
          {vrm ? "See prices near me" : "Continue"}
          <ChevronRight className="h-4 w-4" />
        </Button>
        {!postcodeValid && (
          <button
            type="button"
            onClick={() => onContinue("")}
            className="mx-auto mt-1 block py-2 text-sm text-slate-400 underline underline-offset-2 transition-colors hover:text-slate-200"
          >
            Continue without a postcode
          </button>
        )}
      </form>

      {/* The coverage panel — deliberately BELOW the postcode field.
          Step 3 leads with a price because gating on the postcode once cost
          14% reaching Step 4 against 94%. This has to be the payoff for adding
          detail, never the thing that unlocked the answer. It renders nothing
          at all until the postcode is complete. */}
      <CoverageRing postcode={postcode} service={service} category={category} />

      <div>
        <button
          type="button"
          onClick={onBack}
          className="text-xs text-slate-500 hover:text-slate-400 transition-colors underline underline-offset-2"
        >
          ← Back
        </button>
      </div>
    </div>
  );
}
