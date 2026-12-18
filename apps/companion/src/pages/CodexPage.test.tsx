// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { getCodexIndex, searchCodex, SOURCEBOOK_IDS } from '@lata/game-data';
import CodexPage from './CodexPage';

const state = vi.hoisted(() => ({ atlasEnabled: false }));

vi.mock('../store/useCharacterStore', () => ({
  useCharacterStore: (selector: (value: typeof state) => unknown) => selector(state),
}));

beforeEach(() => { state.atlasEnabled = false; });
afterEach(cleanup);

function search(query: string) {
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search the Codex' }), { target: { value: query } });
}

function choose(name: string, value: string) {
  fireEvent.change(screen.getByRole('combobox', { name }), { target: { value } });
}

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

describe('Val’Daera Codex', () => {
  it('is browsable without creating a character', () => {
    render(<CodexPage />);
    expect(screen.getByRole('heading', { name: 'Val’Daera Codex' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(getCodexIndex().filter(entry => entry.category === 'sourcebook' || entry.sourcebookId !== SOURCEBOOK_IDS.ATLAS_DTR).length + ' entries found');
  });

  it('searches canonical Technicks and opens the rules detail', () => {
    render(<CodexPage />);
    choose('Category', 'technick');
    search('power attack');
    click('View Power Attack');
    expect(screen.getByRole('heading', { name: 'Power Attack' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Prerequisites' })).toBeInTheDocument();
    expect(screen.getByText('Strength 13')).toBeInTheDocument();
    expect(screen.getByText('Enabled in companion settings')).toBeInTheDocument();
  });

  it('preserves browse filters when returning from an entry', () => {
    render(<CodexPage />);
    choose('Category', 'technick');
    search('Power Attack');
    click('View Power Attack');
    click('Back to results');
    expect(screen.getByRole('searchbox')).toHaveValue('Power Attack');
    expect(screen.getByRole('combobox', { name: 'Category' })).toHaveValue('technick');
    expect(screen.getByRole('button', { name: 'View Power Attack' })).toBeInTheDocument();
  });

  it('hides disabled Atlas content from ordinary browsing', () => {
    render(<CodexPage />);
    choose('Category', 'talent');
    search('Antapex');
    expect(screen.queryByRole('button', { name: 'View Antapex' })).not.toBeInTheDocument();
  });

  it('filters enabled sourcebooks and responds to Atlas settings', () => {
    const { rerender } = render(<CodexPage />);
    search('Antapex');
    choose('Category', 'talent');
    choose('Sourcebook filter', 'enabled');
    expect(screen.queryByRole('button', { name: 'View Antapex' })).not.toBeInTheDocument();
    state.atlasEnabled = true;
    rerender(<CodexPage />);
    expect(screen.getByRole('button', { name: 'View Antapex' })).toBeInTheDocument();
  });

  it('supports explicit book filtering when Atlas is enabled', () => {
    state.atlasEnabled = true;
    render(<CodexPage />);
    search('Antapex');
    choose('Category', 'talent');
    choose('Sourcebook filter', SOURCEBOOK_IDS.CORE);
    expect(screen.queryByRole('button', { name: 'View Antapex' })).not.toBeInTheDocument();
    choose('Sourcebook filter', SOURCEBOOK_IDS.ATLAS_DTR);
    expect(screen.getByRole('button', { name: 'View Antapex' })).toBeInTheDocument();
  });

  it('distinguishes untagged catalog entries from verified Corebook content', () => {
    render(<CodexPage />);
    choose('Sourcebook filter', 'unclassified');
    const unclassified = searchCodex(getCodexIndex(), {
      sourcebookIds: new Set<string>(),
      includeUnclassified: true,
    });
    expect(screen.getByRole('status')).toHaveTextContent(unclassified.length + ' entries found');
    expect(screen.queryByRole('button', { name: 'View Power Attack' })).not.toBeInTheDocument();
    if (unclassified.length) {
      expect(within(screen.getByRole('list', { name: 'Codex results' })).getAllByText('Source not recorded').length).toBeGreaterThan(0);
    }
  });

  it('renders weapon statistics from canonical equipment data', () => {
    render(<CodexPage />);
    choose('Category', 'equipment');
    choose('Equipment type', 'weapon');
    search('Stone Hatchet');
    click('View Stone Hatchet');
    expect(screen.getByRole('heading', { name: 'Stone Hatchet' })).toBeInTheDocument();
    expect(screen.getByText('2d6-1')).toBeInTheDocument();
    expect(screen.getByText('slashing')).toBeInTheDocument();
  });

  it('renders race-specific traits and attribute facts', () => {
    render(<CodexPage />);
    choose('Category', 'race');
    search('Human');
    click('View Human');
    expect(screen.getByRole('heading', { name: 'Racial traits' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Skilled' })).toBeInTheDocument();
    expect(screen.getByText('Flexible attribute')).toBeInTheDocument();
  });

  it('browses an enabled sourcebook catalog from its detail page', () => {
    state.atlasEnabled = true;
    render(<CodexPage />);
    choose('Category', 'sourcebook');
    click('View Last Arc Atlas DTR');
    click('Browse this sourcebook');
    expect(screen.getByRole('combobox', { name: 'Sourcebook filter' })).toHaveValue(SOURCEBOOK_IDS.ATLAS_DTR);
    expect(screen.getByRole('combobox', { name: 'Category' })).toHaveValue('all');
    expect(screen.getByRole('button', { name: 'View Antapex' })).toBeInTheDocument();
  });

  it('shows a useful empty state and resets all filters', () => {
    render(<CodexPage />);
    choose('Category', 'equipment');
    choose('Equipment type', 'shield');
    search('no-such-codex-entry-zzzz');
    expect(screen.getByRole('heading', { name: 'No matching entries' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('0 entries found');
    click('Clear filters');
    expect(screen.getByRole('searchbox')).toHaveValue('');
    expect(screen.getByRole('combobox', { name: 'Category' })).toHaveValue('all');
    expect(screen.queryByRole('combobox', { name: 'Equipment type' })).not.toBeInTheDocument();
  });

  it('progressively reveals additional results', () => {
    render(<CodexPage />);
    const resultList = screen.getByRole('list', { name: 'Codex results' });
    expect(within(resultList).getAllByRole('button')).toHaveLength(24);
    click('Show more');
    expect(within(resultList).getAllByRole('button')).toHaveLength(48);
    search('Power Attack');
    expect(screen.getByRole('button', { name: 'View Power Attack' })).toBeInTheDocument();
  });
});
