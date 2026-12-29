import { useEffect, useRef } from 'react';
import { ArrowUpRight, ChevronDown, List, MapPin } from 'lucide-react';
import { categories, keyOf, localTime } from '../presentation.ts';
import { reportLink, sourceOf, type Report } from '../types.ts';

export default function ReportList({
  events,
  selected,
  choose,
  isDemo,
  message,
}: {
  events: Report[];
  selected?: string;
  choose: (id: string) => void;
  isDemo: boolean;
  message: string;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = list.current;
    const active = box?.querySelector<HTMLElement>('.expanded');
    if (
      box &&
      active &&
      (active.offsetTop < box.scrollTop ||
        active.offsetTop + active.offsetHeight > box.scrollTop + box.clientHeight)
    )
      box.scrollTop = active.offsetTop;
  }, [selected]);
  return (
    <section className="panel reports">
      <div className="panelHead">
        <h2>
          <List />
          Latest reports
        </h2>
        <small>Manila time</small>
      </div>
      <div ref={list} className="reportList">
        {events.length === 0 && <p className="empty">{message}</p>}
        {events.map((item) => {
          const { Icon, singular } = categories[item.kind];
          const key = keyOf(item);
          const active = selected === key;
          return (
            <article className={item.kind + (active ? ' expanded' : '')} key={key}>
              <button className="report" onClick={() => choose(key)} aria-expanded={active}>
                <span className="glyph">
                  <Icon />
                </span>
                <span className="copy">
                  <span className="line">
                    <strong>
                      {singular}
                      {item.kind === 'quake' && ' · M' + item.magnitude.toFixed(1)}
                    </strong>
                    <time dateTime={new Date(item.time).toISOString()}>{localTime(item.time)}</time>
                  </span>
                  <span className="place">{item.title}</span>
                </span>
                <ChevronDown className="chevron" />
              </button>
              {active && (
                <div className="detail">
                  <p>
                    <MapPin /> {item.lat.toFixed(3)}° N, {item.lon.toFixed(3)}° E
                  </p>
                  <p>
                    {item.kind === 'quake'
                      ? 'Depth: ' + item.depth.toFixed(1) + ' km'
                      : (isDemo ? 'Example level: ' : 'GDACS level: ') + item.level}
                  </p>
                  {isDemo ? (
                    <b>Simulated example</b>
                  ) : (
                    <a href={reportLink(item)} target="_blank" rel="noreferrer">
                      View {sourceOf(item)} report <ArrowUpRight />
                    </a>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
