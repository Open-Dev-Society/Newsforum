import { Mark } from "@/components/feed/Marks";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Gauge, KeyRound, ShieldCheck } from "lucide-react";
import { currentMember } from "@/lib/member";
import { listKeys } from "@/lib/agent-keys";
import { rateLimit } from "@/lib/agent-api";
import { SITE_CONFIG } from "@/lib/constants";
import { AgentKeys, RequestExample } from "./AgentTools";
import "./agents.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Agent API",
  description:
    "Connect your personal AI agent to the Dear Localhost feed, weekly newsletter and forum with a read-only API key.",
};

export default async function AgentsPage() {
  const user = await currentMember();
  return (
    <>
      <header className="letterhead">
        <div className="shell agent-intro">
          <div className="agent-lead">
            <p className="byline">
              <span />
              Agent API
            </p>
            <h1>
              Connect your <em>agent</em>
              <span>.</span>
            </h1>
            <p className="agent-summary">
              Turn the live feed into a morning briefing, catch up on {SITE_CONFIG.newsletterName},
              or find a forum thread worth joining.
            </p>
            {user ? (
              <a className="primary-button agent-action" href="#keys">
                <KeyRound size={17} />
                Manage API keys
              </a>
            ) : (
              <div className="flex flex-wrap items-center gap-6">
                <Link
                  className="primary-button agent-action"
                  href="/login?mode=signup&next=/agents"
                >
                  <KeyRound size={17} />
                  Get a free API key
                </Link>
                <Link className="archive-link !pb-0" href="/login?next=/agents">
                  Sign in
                </Link>
              </div>
            )}
            <div className="agent-facts">
              <span>
                <ShieldCheck size={16} />
                Read-only access
              </span>
              <span>
                <Gauge size={16} />
                {rateLimit} requests/min per key
              </span>
            </div>
          </div>
          <div className="agent-art" aria-hidden="true">
            <Image priority src="/dispatch/agent-reader.svg" alt="" width={500} height={300} />
            <span>
              <Mark name="openai" className="text-black" />
            </span>
            <span>
              <Mark name="claude" className="text-[#ce5635]" />
            </span>
            <span>
              <Mark
                name="googlegemini"
                className="bg-gradient-to-tr from-[#ee4769] via-[#8d60e2] to-[#277af7]"
              />
            </span>
            <span>
              <Mark name="githubcopilot" className="text-[#24292f]" />
            </span>
          </div>
        </div>
      </header>
      <div className="shell agent-guide">
        {user && (
          <section className="agent-keyring" id="keys">
            <div>
              <h2>Your API keys</h2>
              <p>Give each agent its own key so you can disconnect it at any time.</p>
            </div>
            <div className="min-w-0">
              <AgentKeys initialKeys={await listKeys(user.id)} />
            </div>
          </section>
        )}
        <section aria-labelledby="explore-api">
          <div className="agent-section-title">
            <h2 id="explore-api">Explore the API</h2>
            <div className="agent-docs">
              <a href="/openapi.json" target="_blank" rel="noopener noreferrer">
                OpenAPI schema <ArrowUpRight size={15} />
              </a>
              <a href="/llms.txt" target="_blank" rel="noopener noreferrer">
                llms.txt <ArrowUpRight size={15} />
              </a>
            </div>
          </div>
          <RequestExample base={SITE_CONFIG.url.replace(/\/$/, "")} />
        </section>
        <section className="agent-setup" aria-labelledby="agent-setup-title">
          <h2 id="agent-setup-title">Set up your agent</h2>
          <ol>
            <li>
              <h3>Create a key</h3>
              <p>
                <Link href={user ? "#keys" : "/login?mode=signup&next=/agents"}>
                  {user ? "Name your key" : "Create a free account"}
                </Link>
                {user ? " and select Create key." : " and generate a key for your agent."} Copy it
                when it appears. You’ll only see it once.
              </p>
            </li>
            <li>
              <h3>Connect your client</h3>
              <p>
                Import the <a href="/openapi.json">OpenAPI schema</a> into a compatible client.
                Choose bearer authentication and save the key in its secret settings.
              </p>
            </li>
            <li>
              <h3>Ask for a briefing</h3>
              <p>
                Try one of the example prompts above. Your agent can read public posts and issues.
                It can’t vote, post, or see your saved stories.
              </p>
            </li>
          </ol>
        </section>
      </div>
    </>
  );
}
