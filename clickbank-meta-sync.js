// clickbank-meta-sync.js
// Fetch ClickBank orders and send them to Meta Ads API

import fetch from 'node-fetch';

// Environment variables from Render (no keys in code)
const DEV_KEY = process.env.CLICKBANK_DEV_KEY || "YOUR_DEV_KEY";
const API_KEY = process.env.CLICKBANK_API_KEY || "YOUR_API_KEY";
const META_ACCESS_TOKEN = process.env.META_ACCESS_TOKEN || "YOUR_META_ACCESS_TOKEN";
const META_PIXEL_ID = process.env.META_PIXEL_ID || "YOUR_PIXEL_ID";

// ClickBank API endpoint for transactions
const CLICKBANK_API_URL = "https://api.clickbank.com/rest/1.3/orders/list";

// Meta Ads Conversion API endpoint
const META_API_URL = `https://graph.facebook.com/v17.0/${META_PIXEL_ID}/events`;

// 1️⃣ Fetch orders from ClickBank
async function fetchClickbankOrders() {
    try {
        const response = await fetch(CLICKBANK_API_URL, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
                'Authorization': `${DEV_KEY}:${API_KEY}`
            }
        });

        if (!response.ok) {
            throw new Error(`ClickBank API Error ${response.status}: ${await response.text()}`);
        }

        const data = await response.json();
        console.log(`📦 Found ${data.orderData?.length || 0} orders`);
        return data.orderData || [];

    } catch (error) {
        console.error("❌ Failed to fetch ClickBank orders:", error.message);
        return [];
    }
}

// 2️⃣ Send events to Meta Ads API
async function sendToMeta(order) {
    try {
        const eventData = {
            data: [
                {
                    event_name: "Purchase",
                    event_time: Math.floor(new Date(order.transactionTime).getTime() / 1000),
                    user_data: {
                        em: [hashEmail(order.customer.billing.email)]
                    },
                    custom_data: {
                        currency: order.transactionCurrency,
                        value: parseFloat(order.totalOrderAmount)
                    }
                }
            ]
        };

        const response = await fetch(`${META_API_URL}?access_token=${META_ACCESS_TOKEN}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(eventData)
        });

        if (!response.ok) {
            throw new Error(`Meta API Error ${response.status}: ${await response.text()}`);
        }

        console.log(`✅ Sent order ${order.receipt} to Meta`);

    } catch (error) {
        console.error(`❌ Failed to send order ${order.receipt} to Meta:`, error.message);
    }
}

// 3️⃣ Simple SHA256 hashing for Meta’s email matching
import crypto from 'crypto';
function hashEmail(email) {
    return crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

// 4️⃣ Main runner
(async () => {
    const orders = await fetchClickbankOrders();
    for (const order of orders) {
        await sendToMeta(order);
    }
})();
