import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
    try {
        const { agentId, streamId, apiKey, answer, session_id } = await request.json();

        if (!agentId || !streamId || !apiKey || !answer || !session_id) {
            return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
        }

        const encodedKey = Buffer.from(apiKey).toString('base64');

        console.log('Sending SDP answer for stream:', streamId);
        console.log('Session ID:', session_id?.substring(0, 50) + '...');

        const response = await fetch(`https://api.d-id.com/agents/${agentId}/streams/${streamId}/sdp`, {
            method: 'POST',
            headers: {
                'Authorization': `Basic ${encodedKey}`,
                'Content-Type': 'application/json',
                'Cookie': session_id,
            },
            body: JSON.stringify({
                answer,
                session_id,
            }),
        });

        const data = await response.json();

        if (!response.ok) {
            console.error('SDP exchange failed:', response.status, data);
            return NextResponse.json(data, { status: response.status });
        }

        console.log('SDP exchange successful:', data);

        return NextResponse.json(data);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
