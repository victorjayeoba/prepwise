import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
    try {
        const { agentId, streamId, apiKey, candidate, session_id } = await request.json();

        if (!agentId || !streamId || !apiKey || !candidate || !session_id) {
            return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
        }

        const encodedKey = Buffer.from(apiKey).toString('base64');

        console.log('Sending ICE candidate for stream:', streamId);

        const response = await fetch(`https://api.d-id.com/agents/${agentId}/streams/${streamId}/ice`, {
            method: 'POST',
            headers: {
                'Authorization': `Basic ${encodedKey}`,
                'Content-Type': 'application/json',
                'Cookie': session_id,
            },
            body: JSON.stringify({
                candidate,
                session_id,
            }),
        });

        const data = await response.json();

        if (!response.ok) {
            return NextResponse.json(data, { status: response.status });
        }

        return NextResponse.json(data);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
