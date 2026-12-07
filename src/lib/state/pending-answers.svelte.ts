import {
  answerInvite,
  answerOffer,
  fetchMyInvites,
  fetchMyOffers,
  socialFailure,
  type CollaboratorInvite,
  type NotificationAnswer,
  type OwnershipOffer,
} from "$lib/data/index.js";

// gone is one that expired or was withdrawn before the answer arrived
export type Answered = "accepted" | "declined" | "gone";

// the viewer's collaboration invites and ownership offers still waiting on them, and the ones answered here
export class PendingAnswers {
  invites = $state<CollaboratorInvite[]>([]);
  offers = $state<OwnershipOffer[]>([]);
  loaded = $state(false);
  answered = $state<Record<string, Answered>>({});
  #key: string | null = null;

  async load(fetchFn: typeof fetch, sessionKey: string): Promise<void> {
    this.#key = sessionKey;
    const [invites, offers] = await Promise.all([fetchMyInvites(fetchFn, sessionKey), fetchMyOffers(fetchFn, sessionKey)]);
    if (this.#key !== sessionKey) return;
    this.invites = invites ?? [];
    this.offers = offers ?? [];
    this.loaded = true;
  }

  static id(answer: NotificationAnswer): string {
    return answer.kind === "invite" ? `invite:${answer.id}` : `offer:${answer.chartId}`;
  }

  pending(answer: NotificationAnswer): boolean {
    return answer.kind === "invite"
      ? this.invites.some((invite) => invite.id === answer.id)
      : this.offers.some((offer) => offer.chart_id === answer.chartId);
  }

  // null once it's settled, the error to show otherwise
  async answer(sessionKey: string, answer: NotificationAnswer, accept: boolean): Promise<string | null> {
    const res = answer.kind === "invite" ? await answerInvite(sessionKey, answer.id, accept) : await answerOffer(sessionKey, answer.chartId, accept);
    const gone = !res.ok && (res.code === "error.collaboration.invite_not_found" || res.code === "error.ownership.offer_not_found");
    if (!res.ok && !gone) return socialFailure(res);
    this.answered = { ...this.answered, [PendingAnswers.id(answer)]: gone ? "gone" : accept ? "accepted" : "declined" };
    this.#drop(answer);
    return null;
  }

  #drop(answer: NotificationAnswer): void {
    if (answer.kind === "invite") this.invites = this.invites.filter((invite) => invite.id !== answer.id);
    else this.offers = this.offers.filter((offer) => offer.chart_id !== answer.chartId);
  }
}
