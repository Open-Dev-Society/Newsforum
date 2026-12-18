import { NextResponse } from "next/server";

import { packages, quote, rate } from "@/lib/sponsorship";
import { rows, utc } from "@/lib/press/store";
import { internalError, readJsonBody } from "@/lib/api-utils";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    const company = typeof body?.company === "string" ? body.company.trim() : "";
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const brief = typeof body?.brief === "string" ? body.brief.trim() : "";
    // Older clients may still send an unpriced inquiry without either field.
    const plan = packages.find((item) => item.id === body?.placement);
    const run = body?.run;
    const selection = plan && (run === "single" || run === "four") ? quote(plan, run) : "";
    if (!selection && (body?.placement !== undefined || run !== undefined)) {
      return NextResponse.json(
        { error: "Choose a placement and number of issues." },
        { status: 400 },
      );
    }
    const draft = ["copy", "label", "url"].map((key) =>
      typeof body?.[key] === "string" ? String(body[key]).trim() : "",
    );
    const [copy, label, url] = draft;
    if (
      copy.length > 280 ||
      label.length > 45 ||
      url.length > 500 ||
      (url && (!URL.canParse(url) || !/^https?:\/\//i.test(url)))
    ) {
      return NextResponse.json(
        { error: "Check the length of your copy and use an http or https link." },
        { status: 400 },
      );
    }
    if (
      !company ||
      company.length > 120 ||
      brief.length < 10 ||
      brief.length > 2000 ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        {
          error:
            "Enter your company, a valid email, and at least 10 characters about your campaign.",
        },
        { status: 400 },
      );
    }

    const message = [
      selection && "Requested package — " + selection,
      brief,
      copy && "Sponsor copy — " + copy,
      label && "Link text — " + label,
      url && "Destination — " + url,
    ]
      .filter(Boolean)
      .join("\n");
    await rows(
      `INSERT INTO press.sponsor_inquiries(company,email,brief,created_at,placement,run,amount,creative)
      VALUES(?,?,?,?,?,?,?,?)`,
      [
        company,
        email,
        message,
        utc(),
        plan?.id ?? null,
        run === "single" || run === "four" ? run : null,
        plan && (run === "single" || run === "four") ? rate(plan, run) * 100 : null,
        JSON.stringify({ company, copy, label, url }),
      ],
    );
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    return internalError(
      "POST /api/sponsor",
      error,
      "Couldn’t save your inquiry. Please try again.",
    );
  }
}
