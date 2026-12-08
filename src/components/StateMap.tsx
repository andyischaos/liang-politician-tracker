import { useEffect, useRef, useState } from "react";
import { select } from "d3-selection";
import {
  zoom,
  zoomIdentity,
  type ZoomBehavior,
  type ZoomTransform,
} from "d3-zoom";
import { Minus, Plus, RotateCcw, MoveUpRight } from "lucide-react";
import states from "../assets/us-states.json";
import { fipsToRegion, regions } from "../lib/regions";

type Props = {
  selected: string;
  counts: Record<string, number>;
  onSelect: (region: string) => void;
};
const WIDTH = 975;
const HEIGHT = 610;

export function StateMap({ selected, counts, onSelect }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const behavior = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [transform, setTransform] = useState<ZoomTransform>(zoomIdentity);
  const [hovered, setHovered] = useState("");

  useEffect(() => {
    if (!svgRef.current) return;
    const element = select<SVGSVGElement, unknown>(svgRef.current);
    const controller = zoom<SVGSVGElement, unknown>()
      .extent([
        [0, 0],
        [WIDTH, HEIGHT],
      ])
      .translateExtent([
        [0, 0],
        [WIDTH, HEIGHT],
      ])
      .scaleExtent([1, 16])
      .filter((event: MouseEvent | WheelEvent) =>
        event.type === "wheel" ? event.ctrlKey || event.metaKey : !event.button,
      )
      .on("zoom", (event: { transform: ZoomTransform }) =>
        setTransform(event.transform),
      );
    element.call(controller).on("dblclick.zoom", null);
    behavior.current = controller;
    return () => {
      element.on(".zoom", null);
      behavior.current = null;
    };
  }, []);

  useEffect(() => {
    if (!svgRef.current || !behavior.current) return;
    const state = states.find((item) => fipsToRegion[item.fips] === selected);
    if (!state) {
      select(svgRef.current).call(behavior.current.transform, zoomIdentity);
      return;
    }
    const [[x0, y0], [x1, y1]] = state.bounds;
    const scale = Math.min(
      16,
      0.78 / Math.max((x1 - x0) / WIDTH, (y1 - y0) / HEIGHT),
    );
    const x = Math.min(
      0,
      Math.max(WIDTH * (1 - scale), WIDTH / 2 - (scale * (x0 + x1)) / 2),
    );
    const y = Math.min(
      0,
      Math.max(HEIGHT * (1 - scale), HEIGHT / 2 - (scale * (y0 + y1)) / 2),
    );
    select(svgRef.current).call(
      behavior.current.transform,
      zoomIdentity.translate(x, y).scale(scale),
    );
  }, [selected]);

  function scaleBy(factor: number) {
    if (svgRef.current && behavior.current)
      select(svgRef.current).call(behavior.current.scaleBy, factor);
  }
  function reset() {
    onSelect("");
    if (svgRef.current && behavior.current)
      select(svgRef.current).call(behavior.current.transform, zoomIdentity);
  }
  const active = hovered || selected;

  return (
    <div className="map-shell">
      <div className="map-caption">
        <span className="eyebrow">
          <span className="tiny-dot" /> United States · State view
        </span>
        <a href="#state-selector" className="subtle-link">
          Use state selector <MoveUpRight size={13} />
        </a>
      </div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="state-map"
        role="group"
        aria-labelledby="map-title map-description"
        tabIndex={0}
        data-testid="state-map"
        data-zoom={transform.k.toFixed(3)}
        onKeyDown={(event) => {
          if (event.key === "+" || event.key === "=") {
            event.preventDefault();
            scaleBy(1.5);
          }
          if (event.key === "-") {
            event.preventDefault();
            scaleBy(1 / 1.5);
          }
          const shifts: Record<string, [number, number]> = {
            ArrowLeft: [60, 0],
            ArrowRight: [-60, 0],
            ArrowUp: [0, 60],
            ArrowDown: [0, -60],
          };
          const shift = shifts[event.key];
          if (shift && svgRef.current && behavior.current) {
            event.preventDefault();
            select(svgRef.current).call(
              behavior.current.translateBy,
              shift[0] / transform.k,
              shift[1] / transform.k,
            );
          }
          if (event.key === "Home") {
            event.preventDefault();
            reset();
          }
        }}
      >
        <title id="map-title">Explore politician records by U.S. state</title>
        <desc id="map-description">
          Select a state or use the state selector below. Drag to pan, pinch or
          control-scroll to zoom. Keyboard: plus and minus zoom, arrow keys pan,
          Home resets. Alaska and Hawaii are insets.
        </desc>
        <g transform={transform.toString()}>
          {states.map((state) => {
            const region = fipsToRegion[state.fips];
            if (!region) return null;
            const count = counts[region] ?? 0;
            return (
              <g key={region}>
                <path
                  d={state.path ?? ""}
                  role="button"
                  tabIndex={0}
                  aria-label={`Select ${regions[region]}, ${count} ${count === 1 ? "record" : "records"}`}
                  aria-pressed={selected === region}
                  className={`map-state ${count ? "has-records" : ""} ${selected === region ? "is-selected" : ""}`}
                  onMouseEnter={() => setHovered(region)}
                  onMouseLeave={() => setHovered("")}
                  onFocus={() => setHovered(region)}
                  onBlur={() => setHovered("")}
                  onClick={(event) => {
                    if (!event.defaultPrevented)
                      onSelect(selected === region ? "" : region);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelect(selected === region ? "" : region);
                    }
                  }}
                >
                  <title>
                    {regions[region]} · {count} records in this project
                  </title>
                </path>
                {state.area > 2500 && (
                  <text
                    x={state.centroid[0]}
                    y={state.centroid[1]}
                    className="state-label"
                    fontSize={13 / Math.max(1, transform.k * 0.65)}
                    aria-hidden="true"
                    fill={selected === region ? "#fff" : "#3d3826"}
                  >
                    {region}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </svg>
      <div className="map-hover" aria-live="polite">
        {active ? (
          <>
            <strong>{regions[active]}</strong>
            <span>{counts[active] ?? 0} records in this view</span>
          </>
        ) : (
          <>
            <strong>A growing public record</strong>
            <span>Select any state to explore</span>
          </>
        )}
      </div>
      <div className="map-controls" aria-label="Map controls">
        <button
          type="button"
          aria-label="Zoom in"
          disabled={transform.k >= 15.99}
          onClick={() => scaleBy(1.6)}
        >
          <Plus size={19} />
        </button>
        <output aria-label="Map zoom">{Math.round(transform.k * 100)}%</output>
        <button
          type="button"
          aria-label="Zoom out"
          disabled={transform.k <= 1.001}
          onClick={() => scaleBy(1 / 1.6)}
        >
          <Minus size={19} />
        </button>
        <span className="control-divider" />
        <button
          type="button"
          aria-label="Reset map and state selection"
          onClick={reset}
        >
          <RotateCcw size={17} />
        </button>
      </div>
      <div className="map-bottom">
        <span>
          <i className="legend-swatch filled" /> Has records{" "}
          <i className="legend-swatch" /> Not yet covered
        </span>
        <span>Drag to pan · Ctrl / ⌘ + scroll to zoom</span>
      </div>
    </div>
  );
}
