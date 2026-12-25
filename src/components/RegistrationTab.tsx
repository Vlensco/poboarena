'use client';

import React from 'react';
import { CountryCode, LocaleLang, MatchdayEvent, Player, UserAccount } from '../types';
import { getCopy } from '../lib/i18n';
import { isEventCompletelyFull } from '../lib/capacity';
import { usePoboApp } from '../context/PoboContext';
import { OwlEventCarousel } from './OwlEventCarousel';

interface RegistrationTabProps {
  country?: CountryCode;
  lang?: LocaleLang;
  event: MatchdayEvent;
  eventsList?: MatchdayEvent[];
  onSelectEvent?: (event: MatchdayEvent) => void;
  onJoinEvent: (event: MatchdayEvent) => void;
  onOpenEventPopup?: (event: MatchdayEvent) => void;
  onOpenEventDetail: (eventId: string, eventCountry?: CountryCode) => void;
  onOpenArchive?: () => void;
  confirmed: Player[];
  waiting: Player[];
  currentUser?: UserAccount | null;
  isAnyModalOpen?: boolean;
  onOpenLogin?: () => void;
  onOpenUserDashboard?: () => void;
}

export const RegistrationTab: React.FC<RegistrationTabProps> = ({
  country = 'id',
  lang = 'id',
  event,
  eventsList = [event],
  onJoinEvent,
  onOpenEventPopup,
  onOpenEventDetail,
  currentUser,
  isAnyModalOpen = false,
}) => {
  const { searchQuery, setSearchQuery } = usePoboApp();
  const copy = getCopy(lang);
  const isJoinedByUser = (evt: MatchdayEvent) => {
    if (!currentUser) return false;
    if ((currentUser.joinedEventIds || []).includes(evt.id)) return true;
    return (evt.confirmed || []).some(
      p =>
        (currentUser.email && p.email?.toLowerCase() === currentUser.email.toLowerCase()) ||
        p.wa === currentUser.wa
    );
  };
  // Hide completed/closed events AND hide completely full events for members who haven't joined.
  // If admin later adds slots, isEventCompletelyFull(e) becomes false and the event automatically reappears.
  const allOpenEvents = eventsList.filter(e => {
    if (e.status === 'completed' || e.status === 'closed' || e.status === 'draft') return false;
    if (isEventCompletelyFull(e) && !isJoinedByUser(e)) return false;
    return true;
  });

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredOpenEvents = normalizedQuery
    ? allOpenEvents.filter(evt =>
        `${evt.title} ${evt.venue} ${evt.date} ${evt.description}`
          .toLowerCase()
          .includes(normalizedQuery)
      )
    : allOpenEvents;

  const triggerPopup = onOpenEventPopup || onJoinEvent;

  return (
    <div className="pb-6">
      {filteredOpenEvents.length > 0 ? (
        <OwlEventCarousel
          events={filteredOpenEvents}
          lang={lang}
          country={country}
          currentUser={currentUser || null}
          paused={isAnyModalOpen}
          onSelectEventPopup={triggerPopup}
          onOpenEventDetail={onOpenEventDetail}
        />
      ) : (
        <section className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-10 py-14">
          <div className="pobo-card p-10 text-center space-y-3">
            <p className="pobo-display text-lg font-bold uppercase text-[var(--pobo-ink)]">
              {normalizedQuery ? copy.searchEmptyTitle : copy.noActiveEventsTitle}
            </p>
            <p className="text-xs text-[var(--pobo-ink-muted)]">{copy.noActiveEventsDesc}</p>
            {normalizedQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="bg-[var(--pobo-accent-cta)] hover:bg-[var(--pobo-accent-cta-hover)] text-white px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                {copy.resetFilter}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
