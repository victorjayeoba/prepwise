import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
    try {
        const { agentId, streamId, apiKey, script, session_id } = await request.json();

        if (!agentId || !streamId || !apiKey || !script || !session_id) {
            return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
        }

        const encodedKey = Buffer.from(apiKey).toString('base64');

        console.log('Sending text to stream:', streamId);
        console.log('Text:', script.input);

        // Note: For /agents/{id}/streams/{streamId}, we post the script
        const response = await fetch(`https://api.d-id.com/agents/${agentId}/streams/${streamId}`, {
            method: 'POST',
            headers: {
                'Authorization': `Basic ${encodedKey}`,
                'Content-Type': 'application/json',
                'Cookie': session_id,
            },
            body: JSON.stringify({
                script,
                session_id,
            }),
        });

        const data = await response.json();

        if (!response.ok) {
            console.error('Text sending failed:', response.status, data);
            return NextResponse.json(data, { status: response.status });
        }

        console.log('Text sent successfully:', data);

        return NextResponse.json(data);
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
