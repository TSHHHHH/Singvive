import type { GuideSection } from '../content/guideContent';
import { GuideDiagram } from './GuideDiagram';

/** One guide topic: title, diagram, bullets — shared by HowToPlay and GuideModal. */
export function GuideSectionView({
  section,
  showTitle = true,
  compactTitle = false,
}: {
  section: GuideSection;
  showTitle?: boolean;
  compactTitle?: boolean;
}) {
  return (
    <section className="min-w-0">
      {showTitle && (
        <h3
          className={
            compactTitle
              ? 'mb-1.5 text-plate uppercase text-signal/80'
              : 'mb-1.5 text-plate uppercase text-white/75'
          }
        >
          {section.title}
        </h3>
      )}
      <GuideDiagram topic={section.id} />
      <ul className="mt-3 flex list-disc flex-col gap-3 pl-5 text-read text-concrete-50 marker:text-concrete-400">
        {section.bullets.map((b, i) => (
          <li className="max-w-prose pl-1" key={i}>{b}</li>
        ))}
      </ul>
    </section>
  );
}
