import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
    try {
        const { agentId, apiKey } = await request.json();

        if (!agentId || !apiKey) {
            return NextResponse.json({ error: 'Missing agentId or apiKey' }, { status: 400 });
        }

        // The apiKey should be in format "username:password" or just the API key itself
        // D-ID uses Basic Auth, so we need to base64 encode it
        const encodedKey = Buffer.from(apiKey).toString('base64');

        console.log('Creating stream for agent:', agentId);
        console.log('Encoded key (first 20 chars):', encodedKey.substring(0, 20) + '...');

        const response = await fetch(`https://api.d-id.com/agents/${agentId}/streams`, {
            method: 'POST',
            headers: {
                'Authorization': `Basic ${encodedKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ fluent: true }),
        });

        const data = await response.json();

        console.log('D-ID Response status:', response.status);
        console.log('D-ID Response:', JSON.stringify(data).substring(0, 200));

        if (!response.ok) {
            return NextResponse.json(data, { status: response.status });
        }

        return NextResponse.json(data);
    } catch (error: any) {
        console.error('Error in create stream:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
