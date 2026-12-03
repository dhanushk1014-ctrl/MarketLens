
const express = require("express");
const cors = require("cors");
require("dotenv").config();
const cheerio = require("cheerio");
const prisma = require("./prismaClient");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
const normalizeStringArray = (value) => {
  if (!Array.isArray(value)) return [];
  return [...new Set(
    value
      .filter(item => typeof item === "string")
      .map(item => item.trim())
      .filter(Boolean)
  )];
};

// Home route
app.get("/", (req, res) => {
  res.send("Welcome to MarketLens Backend!");
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "MarketLens backend is running!"
  });
});

// ADD COMPETITOR
app.post("/api/competitors", async (req, res) => {
  try {
   const {
  name,
  website,
  industry,
  location,
  description,
  services,
  serviceCategories,
  technologyTrends
   } = req.body;

    if (!name?.trim() || !industry?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Name and industry are required"
      });
    }

    const competitor = await prisma.competitor.create({
      data: {
        name: name.trim(),
        website: website || null,
        industry: industry.trim(),
        location: location || null,
        description: description || null,
        services: normalizeStringArray(services),
serviceCategories: normalizeStringArray(serviceCategories),
 technologyTrends: normalizeStringArray(technologyTrends)
      }
    });

    res.status(201).json({
      success: true,
      message: "Competitor added successfully!",
      data: competitor
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Failed to add competitor"
    });
  }
});

// GET ALL COMPETITORS
app.get("/api/competitors", async (req, res) => {
  try {
    const competitors = await prisma.competitor.findMany({
      orderBy: { createdAt: "desc" }
    });

    res.json({
      success: true,
      data: competitors
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch competitors"
    });
  }
});

// UPDATE COMPETITOR
app.put("/api/competitors/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid competitor ID"
      });
    }

  const {
  name,
  website,
  industry,
  location,
  description,
  services,
  serviceCategories,
  technologyTrends
} = req.body;
    if (!name?.trim() || !industry?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Name and industry are required"
      });
    }

    const competitor = await prisma.competitor.update({
      where: { id },
      data: {
        name: name.trim(),
        website: website || null,
        industry: industry.trim(),
        location: location || null,
        description: description || null,
        services: normalizeStringArray(services),
serviceCategories: normalizeStringArray(serviceCategories),
technologyTrends: normalizeStringArray(technologyTrends)
      }
    });

    res.json({
      success: true,
      message: "Competitor updated successfully!",
      data: competitor
    });

  } catch (error) {
    console.error(error);

    res.status(error.code === "P2025" ? 404 : 500).json({
      success: false,
      message: error.code === "P2025"
        ? "Competitor not found"
        : "Failed to update competitor"
    });
  }
});

// DELETE COMPETITOR
app.delete("/api/competitors/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid competitor ID"
      });
    }

    await prisma.competitor.delete({
      where: { id }
    });

    res.json({
      success: true,
      message: "Competitor deleted successfully!"
    });

  } catch (error) {
    console.error(error);

    res.status(error.code === "P2025" ? 404 : 500).json({
      success: false,
      message: error.code === "P2025"
        ? "Competitor not found"
        : "Failed to delete competitor"
    });
  }
});

// ======================================
// RESEARCH NOTE APIs
// ======================================

// ADD RESEARCH NOTE
app.post("/api/research-notes", async (req, res) => {
  try {
   const {
  title,
  findings,
  sourceUrl,
  researchDate,
  competitorId,
  serviceCategories,
  technologyTrends
} = req.body;
    const id = Number(competitorId);

    if (!title?.trim() || !findings?.trim() || !Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Title, findings and a valid competitor are required"
      });
    }

    const date = researchDate ? new Date(researchDate) : new Date();

    if (Number.isNaN(date.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid research date"
      });
    }

    const note = await prisma.researchNote.create({
      data: {
        title: title.trim(),
        findings: findings.trim(),
        sourceUrl: sourceUrl?.trim() || null,
        researchDate: date,
competitorId: id,
serviceCategories: normalizeStringArray(serviceCategories),
technologyTrends: normalizeStringArray(technologyTrends)
      },
      include: {
        competitor: true
      }
    });

    res.status(201).json({
      success: true,
      message: "Research note saved successfully!",
      data: note
    });

  } catch (error) {
    console.error(error);

    res.status(error.code === "P2003" ? 404 : 500).json({
      success: false,
      message: error.code === "P2003"
        ? "Selected competitor was not found"
        : "Failed to save research note"
    });
  }
});

// GET ALL RESEARCH NOTES
app.get("/api/research-notes", async (req, res) => {
  try {
    const notes = await prisma.researchNote.findMany({
      include: {
        competitor: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: {
        researchDate: "desc"
      }
    });

    res.json({
      success: true,
      data: notes
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch research notes"
    });
  }
});

// UPDATE RESEARCH NOTE
app.put("/api/research-notes/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid research note ID"
      });
    }

  const {
  title,
  findings,
  sourceUrl,
  researchDate,
  competitorId,
  serviceCategories,
  technologyTrends
} = req.body;

    const competitorNumber = Number(competitorId);
    const date = researchDate ? new Date(researchDate) : new Date();

    if (
      !title?.trim() ||
      !findings?.trim() ||
      !Number.isInteger(competitorNumber) ||
      competitorNumber <= 0 ||
      Number.isNaN(date.getTime())
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid research details"
      });
    }

    const note = await prisma.researchNote.update({
      where: { id },
      data: {
        title: title.trim(),
        findings: findings.trim(),
        sourceUrl: sourceUrl?.trim() || null,
       researchDate: date,
competitorId: competitorNumber,
serviceCategories: normalizeStringArray(serviceCategories),
technologyTrends: normalizeStringArray(technologyTrends)
      },
      include: {
        competitor: true
      }
    });

    res.json({
      success: true,
      message: "Research note updated successfully!",
      data: note
    });

  } catch (error) {
    console.error(error);

    res.status(error.code === "P2025" ? 404 : 500).json({
      success: false,
      message: error.code === "P2025"
        ? "Research note or competitor not found"
        : "Failed to update research note"
    });
  }
});

// DELETE RESEARCH NOTE
app.delete("/api/research-notes/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid research note ID"
      });
    }

    await prisma.researchNote.delete({
      where: { id }
    });

    res.json({
      success: true,
      message: "Research note deleted successfully!"
    });

  } catch (error) {
    console.error(error);

    res.status(error.code === "P2025" ? 404 : 500).json({
      success: false,
      message: error.code === "P2025"
        ? "Research note not found"
        : "Failed to delete research note"
    });
  }
});

/* ======================================
   OPPORTUNITY REGISTER APIs
====================================== */

// ADD OPPORTUNITY
app.post("/api/opportunities", async (req, res) => {
  try {
    const {
      title,
      marketGap,
      description,
      potentialService,
      industry,
      priority,
      status,
      competitorId
    } = req.body;

    if (
      !title?.trim() ||
      !marketGap?.trim() ||
      !description?.trim() ||
      !potentialService?.trim() ||
      !industry?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required opportunity fields"
      });
    }

    const opportunity = await prisma.opportunity.create({
      data: {
        title: title.trim(),
        marketGap: marketGap.trim(),
        description: description.trim(),
        potentialService: potentialService.trim(),
        industry: industry.trim(),
        priority: priority || "Medium",
        status: status || "Identified",
        competitorId:
          competitorId ? Number(competitorId) : null
      },
      include: {
        competitor: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    res.status(201).json({
      success: true,
      message: "Opportunity added successfully!",
      data: opportunity
    });

  } catch (error) {
    console.error(error);

    res.status(error.code === "P2003" ? 400 : 500).json({
      success: false,
      message: "Failed to add opportunity. Check the selected competitor."
    });
  }
});

// GET ALL OPPORTUNITIES
app.get("/api/opportunities", async (req, res) => {
  try {
    const opportunities = await prisma.opportunity.findMany({
      include: {
        competitor: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    res.json({
      success: true,
      data: opportunities
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch opportunities"
    });
  }
});

// UPDATE OPPORTUNITY
app.put("/api/opportunities/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid opportunity ID"
      });
    }

    const {
      title,
      marketGap,
      description,
      potentialService,
      industry,
      priority,
      status,
      competitorId
    } = req.body;

    if (
      !title?.trim() ||
      !marketGap?.trim() ||
      !description?.trim() ||
      !potentialService?.trim() ||
      !industry?.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields"
      });
    }

    const opportunity = await prisma.opportunity.update({
      where: { id },
      data: {
        title: title.trim(),
        marketGap: marketGap.trim(),
        description: description.trim(),
        potentialService: potentialService.trim(),
        industry: industry.trim(),
        priority: priority || "Medium",
        status: status || "Identified",
        competitorId:
          competitorId ? Number(competitorId) : null
      },
      include: {
        competitor: {
          select: {
            id: true,
            name: true
          }
        }
      }
    });

    res.json({
      success: true,
      message: "Opportunity updated successfully!",
      data: opportunity
    });

  } catch (error) {
    console.error(error);

    res.status(
      error.code === "P2025" ? 404 :
      error.code === "P2003" ? 400 : 500
    ).json({
      success: false,
      message: error.code === "P2025"
        ? "Opportunity not found"
        : "Failed to update opportunity"
    });
  }
});

// DELETE OPPORTUNITY
app.delete("/api/opportunities/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid opportunity ID"
      });
    }

    await prisma.opportunity.delete({
      where: { id }
    });

    res.json({
      success: true,
      message: "Opportunity deleted successfully!"
    });

  } catch (error) {
    console.error(error);

    res.status(error.code === "P2025" ? 404 : 500).json({
      success: false,
      message: error.code === "P2025"
        ? "Opportunity not found"
        : "Failed to delete opportunity"
    });
  }
});
// WEBSITE METADATA EXTRACTION
app.post("/api/website-metadata", async (req, res) => {
  try {
    const { website } = req.body;

    if (!website) {
      return res.status(400).json({
        success: false,
        message: "Please enter a website URL",
      });
    }

    let url;

    try {
      url = new URL(website);
    } catch {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid website URL",
      });
    }

    if (
      !["http:", "https:"].includes(url.protocol) ||
      !url.hostname ||
      url.hostname === "localhost" ||
      url.hostname.endsWith(".localhost") ||
      url.hostname === "127.0.0.1" ||
      url.hostname === "::1" ||
      url.hostname.startsWith("10.") ||
      url.hostname.startsWith("192.168.") ||
      url.hostname.startsWith("169.254.") ||
      /^172\.(1[6-9]|2[0-9]|3[01])\./.test(url.hostname)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a publicly accessible website URL",
      });
    }

    const response = await fetch(url.toString(), {
      signal: AbortSignal.timeout(10000),
      redirect: "error",
      headers: {
        "User-Agent": "MarketLens/1.0",
      },
    });

    if (!response.ok) {
      return res.status(400).json({
        success: false,
        message: "Unable to access this website",
      });
    }

    const contentType = response.headers.get("content-type") || "";

    if (!contentType.includes("text/html")) {
      return res.status(400).json({
        success: false,
        message: "The URL did not return an HTML webpage",
      });
    }

    const contentLength = Number(
      response.headers.get("content-length") || 0
    );

    if (contentLength > 2 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: "The webpage is too large to process",
      });
    }

    const html = await response.text();

    if (html.length > 2 * 1024 * 1024) {
      return res.status(400).json({
        success: false,
        message: "The webpage is too large to process",
      });
    }

    const $ = cheerio.load(html);

    const title = $("title").first().text().trim();

    const description =
      $('meta[name="description"]').attr("content") ||
      $('meta[property="og:description"]').attr("content") ||
      "";

    res.json({
      success: true,
      data: {
        website: url.toString(),
        title: title || "Title not found",
        description: description.trim() || "Description not found",
      },
    });
  } catch (error) {
    console.error("Website extraction error:", error.message);

    res.status(500).json({
      success: false,
      message: "Could not extract website information. Check the URL and try again.",
    });
  }
});


 

const { GoogleGenAI } = require("@google/genai");

// GEMINI AI COMPETITOR SUMMARY
app.post("/api/ai/competitor-summary", async (req, res) => {
  try {
    const {
      name,
      website,
      industry,
      location,
      description,
      services
    } = req.body || {};

    if (!name || !industry) {
      return res.status(400).json({
        success: false,
        message: "Competitor name and industry are required."
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        success: false,
        message: "Gemini API key is missing."
      });
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY
    });

    const prompt = `
You are a professional market research analyst.

Analyse the competitor using only the supplied information.

Company: ${name}
Website: ${website || "Not provided"}
Industry: ${industry}
Location: ${location || "Not provided"}
Description: ${description || "Not provided"}
Services: ${
      Array.isArray(services)
        ? services.join(", ")
        : services || "Not provided"
    }

Create a professional summary with these sections:

1. Company Overview
2. Main Services
3. Target Market
4. Competitive Position
5. Key Observations

Use simple professional language.
Do not invent facts.
Clearly mention when information is insufficient.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: prompt
    });

    res.json({
      success: true,
      summary: response.text
    });

  } catch (error) {
    console.error("Gemini Summary Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to generate competitor summary.",
      error: error.message
    });
  }
});

// ======================================
// AI MARKET OPPORTUNITY DETECTION
// ======================================

app.post("/api/ai/market-opportunities", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        success: false,
        message: "Gemini API key is missing."
      });
    }

    // Get saved competitors from PostgreSQL
    const competitors = await prisma.competitor.findMany({
    select: {
  name: true,
  industry: true,
  location: true,
  description: true,
  services: true,
  serviceCategories: true,
  technologyTrends: true
}
    });

    if (competitors.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Add at least two competitors before detecting market opportunities."
      });
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY
    });

    const prompt = `
You are a professional market research analyst.

Analyse the following competitor information:

${JSON.stringify(competitors, null, 2)}

Identify possible market opportunities based on gaps
or differences in the services offered by these competitors.

Return ONLY a valid JSON array.

Each object must contain these fields:

{
  "title": "Short opportunity title",
  "marketGap": "Potential gap identified from the supplied data",
  "description": "Explanation of the opportunity",
  "potentialService": "Suggested service or solution",
  "industry": "Relevant industry",
  "priority": "High, Medium, or Low"
}

Rules:
- Generate 3 to 5 useful suggestions.
- Do not invent competitor facts.
- Do not claim that a gap is proven.
- Treat each opportunity as a hypothesis for further research.
- Use only the supplied competitor information.
- Priority must be High, Medium, or Low.
- Return JSON only, without Markdown.
`;

   
let response;
let attempts = 0;
const maxAttempts = 3;

while (attempts < maxAttempts) {
  try {
    response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: prompt
    });

    break;

  } catch (error) {
    attempts++;

    const isTemporaryError =
      error.status === 503 ||
      error.status === 429 ||
      error.message?.includes("UNAVAILABLE");

    if (!isTemporaryError || attempts >= maxAttempts) {
      throw error;
    }

    console.log(
      `Gemini temporarily unavailable. Retry ${attempts}/${maxAttempts}...`
    );

    await new Promise(resolve =>
      setTimeout(resolve, attempts * 3000)
    );
  }
}


    const responseText = response.text || "";

    // Extract JSON array from the AI response
    const jsonStart = responseText.indexOf("[");
    const jsonEnd = responseText.lastIndexOf("]");

    if (jsonStart === -1 || jsonEnd === -1) {
      throw new Error("Gemini did not return a valid JSON array.");
    }

    const suggestions = JSON.parse(
      responseText.slice(jsonStart, jsonEnd + 1)
    );

    if (!Array.isArray(suggestions)) {
      throw new Error("Invalid opportunity response.");
    }

    const validPriorities = ["High", "Medium", "Low"];

    const cleanedSuggestions = suggestions.map(item => ({
      title: String(item.title || ""),
      marketGap: String(item.marketGap || ""),
      description: String(item.description || ""),
      potentialService: String(item.potentialService || ""),
      industry: String(item.industry || ""),
      priority: validPriorities.includes(item.priority)
        ? item.priority
        : "Medium"
    })).filter(item =>
      item.title &&
      item.marketGap &&
      item.description &&
      item.potentialService &&
      item.industry
    );

    if (cleanedSuggestions.length === 0) {
      throw new Error("No valid opportunities were generated.");
    }

    res.json({
      success: true,
      count: cleanedSuggestions.length,
      data: cleanedSuggestions
    });

  } catch (error) {
    console.error("AI Opportunity Detection Error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to detect market opportunities.",
      error: error.message
    });
  }
});



// START SERVER
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`MarketLens server running on port ${PORT}`);
});
