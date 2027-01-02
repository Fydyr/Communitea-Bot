import axios from "axios";
import { LoggerService } from "./LoggerService";
import { GeminiService } from "./GeminiService";
import { AnecdoteService } from "./AnecdoteService";
import { parseFeed } from "./rssParser";
import { feedsForThemes } from "./newsFeeds";
import { selectItems } from "./newsSelection";
import {
  FEED_TIMEOUT_MS,
  MAX_FEED_BYTES,
  MAX_REDIRECTS,
  validateFeedUrl,
} from "./urlSafety";
import { MIN_ITEMS, type NewsDigest, type NewsItem, type RawFeedItem } from "./newsTypes";
import type { Language, Theme } from "./GuildSettingsService";

const FEED_USER_AGENT = "Discord Bot News/1.0 (+https://github.com/Fydyr/discord-bot)";

export interface CustomFeedInput {
  url: string;
  name?: string | null;
}

interface FeedTarget {
  url: string;
  source: string;
}

export class NewsSourceService {
  /** Nom de source lisible déduit de l'URL du flux (ex. "krebsonsecurity.com"). */
  private static sourceNameOf(feedUrl: string): string {
    try {
      return new URL(feedUrl).hostname.replace(/^www\./, "");
    } catch {
      return feedUrl;
    }
  }

  /**
   * Télécharge un flux RSS avec validation anti-SSRF avant la requête et à
   * chaque redirection HTTP (max 3), timeout et limite de taille.
   */
  private static async fetchFeedText(initialUrl: string): Promise<string> {
    let currentUrl = initialUrl;

    for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
      const validation = await validateFeedUrl(currentUrl);
      if (!validation.ok) {
        throw new Error(`Flux RSS bloqué (anti-SSRF: ${validation.reason})`);
      }

      const response = await axios.get(validation.url, {
        timeout: FEED_TIMEOUT_MS,
        maxRedirects: 0,
        maxContentLength: MAX_FEED_BYTES,
        maxBodyLength: MAX_FEED_BYTES,
        responseType: "text",
        validateStatus: (status) => (status >= 200 && status < 300) || (status >= 300 && status < 400),
        headers: { "User-Agent": FEED_USER_AGENT, Accept: "application/rss+xml, application/xml, text/xml" },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers?.location;
        if (!location || typeof location !== "string") {
          throw new Error(`Redirection HTTP invalide (${response.status})`);
        }
        if (redirectCount === MAX_REDIRECTS) {
          throw new Error("Trop de redirections HTTP");
        }
        currentUrl = new URL(location, validation.url).toString();
        continue;
      }

      return String(response.data);
    }

    throw new Error("Trop de redirections HTTP");
  }

  /**
   * Récupère et parse tous les flux, en ignorant ceux qui échouent : un flux
   * mort ne doit pas priver le digest des autres.
   */
  private static async fetchFeeds(targets: FeedTarget[]): Promise<RawFeedItem[]> {
    const results = await Promise.allSettled(
      targets.map(async (target) => {
        const xml = await this.fetchFeedText(target.url);
        return parseFeed(xml, target.source);
      })
    );

    const items: RawFeedItem[] = [];

    for (const [index, result] of results.entries()) {
      if (result.status === "fulfilled") {
        items.push(...result.value);
      } else {
        await LoggerService.warning(
          `Flux RSS injoignable (${targets[index].url}): ${String(result.reason).substring(0, 150)}`
        );
      }
    }

    return items;
  }

  /** Fusionne les flux personnalisés (prioritaires) et ceux des thèmes sans doublons. */
  private static buildTargets(themes: Theme[], customFeeds: CustomFeedInput[]): FeedTarget[] {
    const seen = new Set<string>();
    const targets: FeedTarget[] = [];

    for (const feed of customFeeds) {
      const url = feed.url.trim();
      if (!url || seen.has(url)) continue;
      seen.add(url);
      targets.push({
        url,
        source: feed.name?.trim() || this.sourceNameOf(url),
      });
    }

    for (const url of feedsForThemes(themes)) {
      if (seen.has(url)) continue;
      seen.add(url);
      targets.push({
        url,
        source: this.sourceNameOf(url),
      });
    }

    return targets;
  }

  /** Niveau 1 : flux RSS, résumés par Gemini, mode dégradé si les résumés échouent. */
  private static async fromRss(
    language: Language,
    themes: Theme[],
    sentUrls: Set<string>,
    now: Date,
    customFeeds: CustomFeedInput[]
  ): Promise<NewsDigest | null> {
    const targets = this.buildTargets(themes, customFeeds);
    if (targets.length === 0) {
      return null;
    }

    const raw = await this.fetchFeeds(targets);
    const selected = selectItems(raw, sentUrls, now);

    if (selected.length < MIN_ITEMS) {
      await LoggerService.info(`News RSS : ${selected.length} article(s) exploitable(s), niveau insuffisant`);
      return null;
    }

    const summaries = await GeminiService.summarizeNewsItems(
      selected.map((item) => ({ title: item.title, description: item.description, source: item.source })),
      language
    );

    const items: NewsItem[] = selected.map((item, index) => ({
      title: item.title,
      url: item.url,
      summary: summaries ? summaries[index] : "",
      source: item.source,
    }));

    if (!summaries) {
      await LoggerService.warning("News RSS : résumés indisponibles, publication en mode dégradé");
    }

    return { items, tier: "rss", degraded: summaries === null };
  }

  /** Retire les articles déjà publiés d'une liste renvoyée par Gemini. */
  private static withoutSent(items: NewsItem[], sentUrls: Set<string>): NewsItem[] {
    return items.filter((item) => !sentUrls.has(item.url));
  }

  /**
   * Construit le digest d'un serveur en descendant la cascade : flux RSS, puis
   * Gemini avec recherche Google, puis Gemini seul. Renvoie null si les trois
   * niveaux échouent — c'est ce qui déclenche le retry côté NewsService.
   */
  public static async buildDigest(
    language: Language,
    themes: Theme[],
    sentUrls: Set<string>,
    now: Date = new Date(),
    customFeeds: CustomFeedInput[] = []
  ): Promise<NewsDigest | null> {
    const themesContext = AnecdoteService.buildThemesContext(themes);

    const fromRss = await this.fromRss(language, themes, sentUrls, now, customFeeds);
    if (fromRss) {
      return fromRss;
    }

    const searched = await GeminiService.searchNews(themesContext, language);
    if (searched) {
      const items = this.withoutSent(searched, sentUrls);
      if (items.length >= MIN_ITEMS) {
        return { items, tier: "search", degraded: false };
      }
      await LoggerService.info("News recherche : trop d'articles déjà publiés, passage au niveau suivant");
    }

    const generated = await GeminiService.generateNewsDigest(themesContext, language);
    if (generated) {
      const items = this.withoutSent(generated, sentUrls);
      if (items.length >= MIN_ITEMS) {
        return { items, tier: "generated", degraded: false };
      }
    }

    await LoggerService.error("News : les trois niveaux de sourcing ont échoué");
    return null;
  }
}
