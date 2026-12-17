import type { ReactNode } from 'react';
import type { CodexEntry, CodexEquipmentEntry, SourcebookId } from '@lata/game-data';

import { entryCategoryLabel, entrySourceLabel } from './codexLabels';

type Fact = readonly [label: string, value: string | number | undefined | null];

function Facts({ facts }: { facts: readonly Fact[] }) {
  const visible = facts.filter(([, value]) => value !== undefined && value !== null && value !== '');
  if (!visible.length) return null;
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {visible.map(([label, value]) => (
        <div key={label} className="rounded-lg border border-arc-border bg-arc-bg p-3">
          <dt className="text-xs text-slate-400">{label}</dt>
          <dd className="mt-1 break-words text-sm font-semibold text-slate-100">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-t border-arc-border pt-4">
      <h3 className="font-serif text-lg font-semibold text-slate-100">{title}</h3>
      {children}
    </section>
  );
}

function Terms({ values }: { values: readonly string[] | undefined }) {
  if (!values?.length) return <p className="text-sm text-slate-400">Not listed in the catalog.</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {values.map((value, index) => (
        <li key={value + ':' + index} className="rounded-md border border-arc-border bg-arc-bg px-3 py-1.5 text-sm text-slate-200">{value}</li>
      ))}
    </ul>
  );
}

function field(record: object, key: string): unknown {
  return (record as Record<string, unknown>)[key];
}

function textField(record: object, key: string): string | undefined {
  const value = field(record, key);
  return typeof value === 'string' ? value : undefined;
}

function stringList(record: object, key: string): string[] {
  const value = field(record, key);
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function yesNo(value: unknown): string | undefined {
  return typeof value === 'boolean' ? (value ? 'Yes' : 'No') : undefined;
}

function signed(value: number): string {
  return value > 0 ? '+' + value : String(value);
}

function equipmentFacts(entry: CodexEquipmentEntry): Fact[] {
  const common: Fact[] = [
    ['Cost', entry.data.cost],
    ['Bulk', entry.data.bulk],
    ['Availability', entry.data.availability],
  ];
  switch (entry.equipmentKind) {
    case 'weapon':
      return [...common, ['Weapon category', entry.data.category], ['Size', entry.data.size],
        ['Damage', entry.data.damage], ['Damage type', entry.data.damageType],
        ['Attack bonus', entry.data.atkBonus], ['Capacity', entry.data.capacity]];
    case 'armor':
      return [...common, ['Armour type', entry.data.type], ['Reflex bonus', entry.data.reflexBonus],
        ['Damage reduction', entry.data.dr], ['Maximum AGI bonus', entry.data.maxAgiBonus],
        ['Check penalty', entry.data.checkPenalty]];
    case 'shield':
      return [...common, ['Size', entry.data.size], ['Attack bonus', entry.data.atkBonus]];
    case 'tome':
      return [...common, ['Field', entry.data.field]];
    case 'instrument':
      return [...common, ['Performance bonus', entry.data.performanceBonus]];
    case 'mask':
      return common;
  }
}

function EntryContent({ entry }: { entry: CodexEntry }) {
  switch (entry.category) {
    case 'race': {
      const data = entry.data;
      const languages = stringList(data, 'languages');
      return (
        <>
          <Facts facts={[
            ['Size', data.size], ['Speed', data.speed],
            ['Special senses', textField(data, 'specialSenses')],
            ['Languages', languages.join(', ')],
          ]} />
          <Section title="Attribute adjustments">
            <Facts facts={Object.entries(data.attributeAdjustments ?? {}).map(([key, value]) =>
              [key === 'any' ? 'Flexible attribute' : key.toUpperCase(), signed(value)] as const)} />
          </Section>
          <Section title="Attribute caps">
            <Facts facts={Object.entries(data.attributeCaps ?? {}).map(([key, value]) => [key.toUpperCase(), value] as const)} />
          </Section>
          <Section title="Racial traits">
            <ul className="space-y-3">
              {(data.traits ?? []).map((trait, index) => (
                <li key={trait.name + ':' + index} className="rounded-lg bg-arc-bg p-3">
                  <h4 className="font-semibold text-arc-gold">{trait.name}</h4>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-300">{trait.description}</p>
                </li>
              ))}
            </ul>
          </Section>
        </>
      );
    }
    case 'class': {
      const data = entry.data;
      const requirements = data.requirements;
      return (
        <>
          <Facts facts={[
            ['Class type', data.type ?? 'base'], ['Initiative', data.initiativeDie],
            ['Starting HP', data.startingHp], ['HP per level', data.hpPerLevel],
            ['Starting MP', data.startingMp], ['MP per level', data.mpPerLevel],
            ['Starting gold', data.startingGold], ['Starting trained skills', data.baseTrainedSkillsCount],
          ]} />
          {data.defenseBonuses && (
            <Section title="Defence bonuses">
              <Facts facts={[
                ['Reflex', signed(data.defenseBonuses.reflex)],
                ['Fortitude', signed(data.defenseBonuses.fortitude)],
                ['Will', signed(data.defenseBonuses.will)],
              ]} />
            </Section>
          )}
          {requirements && (
            <Section title="Requirements">
              <Facts facts={[[ 'Minimum level', requirements.level ]]} />
              {requirements.skills?.length ? <><h4 className="text-sm font-semibold">Skills</h4><Terms values={requirements.skills} /></> : null}
              {requirements.technicks?.length ? <><h4 className="text-sm font-semibold">Technicks</h4><Terms values={requirements.technicks} /></> : null}
              {requirements.talents?.length ? <><h4 className="text-sm font-semibold">Talents</h4><Terms values={requirements.talents} /></> : null}
              {requirements.special && <p className="text-sm text-slate-300">{requirements.special}</p>}
            </Section>
          )}
          <Section title="Class skills"><Terms values={data.classSkills} /></Section>
          <Section title="Starting Technicks"><Terms values={data.startingTechnicks} /></Section>
        </>
      );
    }
    case 'skill':
      return <Facts facts={[
        ['Attribute', entry.data.attribute.toUpperCase()],
        ['Armour penalty applies', yesNo(entry.data.armorPenalty)],
        ['Trained only', yesNo(field(entry.data, 'trainedOnly'))],
      ]} />;
    case 'technick':
    case 'talent':
      return (
        <>
          <Facts facts={[
            ['Repeatable', yesNo(field(entry.data, 'repeatable'))],
            ['Class', textField(entry.data, 'classId')],
            ['Talent tree', textField(entry.data, 'talentTreeId')],
          ]} />
          <Section title="Prerequisites">
            <p className="whitespace-pre-wrap text-sm text-slate-300">{textField(entry.data, 'prerequisiteText') || 'Not recorded.'}</p>
          </Section>
        </>
      );
    case 'equipment':
      return <Facts facts={equipmentFacts(entry)} />;
    case 'zodiac': {
      const data = entry.data;
      return (
        <>
          <Facts facts={[
            ['Symbol', data.symbol], ['Title', data.title], ['Month', data.month],
            ['Celestial', data.celestial], ['Domain', data.domain],
            ['Celestial type', data.celestialType],
          ]} />
          <Section title="Associated skills"><Terms values={data.associatedSkills} /></Section>
          <Section title="Compatible signs"><Terms values={data.compatible} /></Section>
          <Section title="Incompatible signs"><Terms values={data.incompatible} /></Section>
        </>
      );
    }
    case 'sourcebook':
      return <Facts facts={[
        ['Version', entry.data.version],
        ['Enabled by default', yesNo(entry.data.enabledByDefault)],
      ]} />;
  }
}

interface CodexEntryDetailProps {
  entry: CodexEntry;
  enabledSourcebooks: ReadonlySet<string>;
  onBrowseSourcebook: (sourcebookId: SourcebookId) => void;
}

export default function CodexEntryDetail({
  entry,
  enabledSourcebooks,
  onBrowseSourcebook,
}: CodexEntryDetailProps) {
  return (
    <article className="space-y-5 rounded-xl border border-arc-border bg-arc-card p-4 sm:p-6">
      <header className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-arc-gold">{entryCategoryLabel(entry)}</p>
        <h2 className="font-serif text-2xl font-bold text-slate-100 sm:text-3xl">{entry.name}</h2>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
          <span>{entrySourceLabel(entry)}</span>
          {entry.sourcebookId !== null && (
            <span className={enabledSourcebooks.has(entry.sourcebookId) ? 'text-emerald-300' : 'text-amber-300'}>
              {enabledSourcebooks.has(entry.sourcebookId) ? 'Enabled in companion settings' : 'Not enabled in companion settings'}
            </span>
          )}
        </div>
      </header>
      {entry.description && entry.category !== 'race' && (
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">{entry.description}</p>
      )}
      <EntryContent entry={entry} />
      {entry.category === 'sourcebook' && (
        <button
          type="button"
          onClick={() => onBrowseSourcebook(entry.data.id)}
          className="min-h-11 rounded-lg border border-arc-gold px-4 text-sm font-semibold text-arc-gold hover:bg-arc-gold/10"
        >
          Browse this sourcebook
        </button>
      )}
    </article>
  );
}
