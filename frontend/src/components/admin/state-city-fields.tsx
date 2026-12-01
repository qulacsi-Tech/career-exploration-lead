"use client";

import { useState } from "react";
import type { IndiaGeo } from "@/lib/api";

/*
  State and city as two dropdowns: pick a state, then one of its districts. Same idea as the
  location form on the homepage panel.

  A college's city is often not a district's name (a hub such as Delhi NCR spans several; Bengaluru
  is listed once, as the city, not as its Urban and Rural districts), so the city list ends with "Other, type it" and a
  text box. Whatever is chosen or typed goes out as the ordinary `state` and `city` fields.

  Without the lists (the API could not give them) both fall back to plain text boxes, as before.
*/

const box = "mt-1.5 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none";
const OTHER = "__other__";

export function StateCityFields({
  geo,
  defaultState = "",
  defaultCity = "",
  required = true,
}: {
  geo: IndiaGeo;
  /** What the two start on, when editing a saved record. */
  defaultState?: string;
  defaultCity?: string;
  /** False where both are optional, such as a student's profile. */
  required?: boolean;
}) {
  const states = Object.keys(geo).sort();
  const [state, setState] = useState(defaultState in geo ? defaultState : "");
  // A saved city that is a district of the saved state is picked; anything else was typed under "Other".
  const savedIsDistrict = !!defaultCity && (geo[defaultState] ?? []).includes(defaultCity);
  const [choice, setChoice] = useState(savedIsDistrict ? defaultCity : defaultCity && defaultState in geo ? OTHER : ""); // a district, OTHER, or "" for none yet
  const [typed, setTyped] = useState(defaultCity && !savedIsDistrict ? defaultCity : "");
  const star = required ? <span className="text-brand">*</span> : null;

  if (states.length === 0) {
    return (
      <>
        <div>
          <label htmlFor="city" className="block text-xs font-semibold text-ink">City {star}</label>
          <input id="city" name="city" required={required} defaultValue={defaultCity} placeholder="Bengaluru" className={box} />
        </div>
        <div>
          <label htmlFor="state" className="block text-xs font-semibold text-ink">State {star}</label>
          <input id="state" name="state" required={required} defaultValue={defaultState} placeholder="Karnataka" className={box} />
        </div>
      </>
    );
  }

  const districts = state ? (geo[state] ?? []) : [];
  const city = choice === OTHER ? typed.trim() : choice;

  return (
    <>
      <div>
        <label htmlFor="state-pick" className="block text-xs font-semibold text-ink">
          State {star}
        </label>
        <select
          id="state-pick"
          required={required}
          value={state}
          onChange={(e) => {
            setState(e.target.value);
            // The old state's district means nothing in the new one.
            setChoice("");
            setTyped("");
          }}
          className={box}
        >
          <option value="">Select a state</option>
          {states.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <input type="hidden" name="state" value={state} />
      </div>

      <div>
        <label htmlFor="city-pick" className="block text-xs font-semibold text-ink">
          City {star}
        </label>
        <select
          id="city-pick"
          required={required}
          disabled={!state}
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
          className={`${box} disabled:opacity-60`}
        >
          <option value="">{state ? "Select a city or district" : "Select a state first"}</option>
          {districts.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
          {state && <option value={OTHER}>Other: type the city</option>}
        </select>
        {choice === OTHER && (
          <input
            aria-label="City name"
            required={required}
            autoFocus
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="e.g. Bengaluru"
            maxLength={200}
            className={box}
          />
        )}
        <input type="hidden" name="city" value={city} />
      </div>
    </>
  );
}
