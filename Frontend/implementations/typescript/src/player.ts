// Copyright Epic Games, Inc. All Rights Reserved.

export * from '@epicgames-ps/lib-pixelstreamingfrontend-ue5.6';
export * from '@epicgames-ps/lib-pixelstreamingfrontend-ui-ue5.6';
import { dataChannelRequest } from '@epicgames-ps/lib-pixelstreamingcommon-ue5.6/dist/types/Messages/signalling_messages';
import { Config, PixelStreaming, Logger, LogLevel } from '@epicgames-ps/lib-pixelstreamingfrontend-ue5.6';
import { Application, PixelStreamingApplicationStyle } from '@epicgames-ps/lib-pixelstreamingfrontend-ui-ue5.6';
const PixelStreamingApplicationStyles =
    new PixelStreamingApplicationStyle();
PixelStreamingApplicationStyles.applyStyleSheet();

// expose the pixel streaming object for hooking into. tests etc.
declare global {
    interface Window { pixelStreaming: PixelStreaming; }
}

document.body.onload = function() {
    Logger.InitLogging(LogLevel.Warning, true);

	// Create a config object
	const config = new Config({ useUrlParams: true });

	// Create the main Pixel Streaming object for interfacing with the web-API of Pixel Streaming
	const stream = new PixelStreaming(config);

	const application = new Application({
		stream,
		onColorModeChanged: (isLightMode) => PixelStreamingApplicationStyles.setColorMode(isLightMode)
	});
	document.body.appendChild(application.rootElement);

	window.pixelStreaming = stream;

	// Listen for postMessage from parent React app
	window.addEventListener('message', (event) => {
		// Verify origin for security (adjust this to your React app's origin)
		const allowedOrigins = ['http://localhost:3000', 'https://localhost.arena-ai.com', 'https://ghost.anduril.atlas-gov.arena-ai.com'];
		if (!allowedOrigins.includes(event.origin)) {
			console.warn('Message received from unauthorized origin:', event.origin, 'Allowed origins:', allowedOrigins);
			return;
		}
		console.log('event', event);
	// Parse the JSON string if it's a string
	let messageData;
	try {
    	messageData = event.data;
	} catch (error) {
    	console.error('Failed to parse message data:', error);
    	return;
}

const {type, data} = messageData;        
		
		switch (type) {
			case 'flightTrajectory':
				// Send data to Unreal Engine via data channel
				if (stream && data) {
					try {
						const decimatedData = decimateArrays(data.data, 100);
						console.log('decimatedData', decimatedData);
						stream.emitUIInteraction({type: "flightTrajectory", decimatedData});
					} catch (error) {
						console.error('Failed to send data to UE:', error);
					}
				}
				break
			case 'takeoffLocations':
				// Send data to Unreal Engine via data channel
				if (stream && data) {
					try {
						stream.emitUIInteraction({type: "takeoffLocations"});
					} catch (error) {
						console.error('Failed to send data to UE:', error);
					}
				}
				break
			default:
				console.log('Unknown message type from parent:', event, type);
		}
	});

	const decimateArrays = (data: any, skipFactor: number) =>{
    const decimated = {...data};
    ['yaw', 'roll', 'pitch', 'altitude', 'latitude', 'longitude', 'color_by', 'timestamps'].forEach(field => {
        if (data[field] && Array.isArray(data[field])) {
            const original = data[field];
            const newArray = [];
            // Always include first point
            newArray.push(original[0]);
            // Add every skipFactor-th point
            for (let i = skipFactor; i < original.length; i += skipFactor) {
                newArray.push(original[i]);
            }
            // Always include last point
            if (original.length > 1) {
                newArray.push(original[original.length - 1]);
            }
            decimated[field] = newArray;
        }
    });
    return decimated;
}

	// Send connection status updates to parent React app
	stream.addEventListener('webRtcConnecting', () => {
		window.parent.postMessage({
			type: 'pixelStreaming_connectionStatus',
			data: { status: 'connecting' }
		}, '*');
	});

	stream.addEventListener('webRtcConnected', () => {
		window.parent.postMessage({
			type: 'pixelStreaming_connectionStatus',
			data: { status: 'connected' }
		}, '*');
	});

	stream.addEventListener('webRtcDisconnected', () => {
		window.parent.postMessage({
			type: 'pixelStreaming_connectionStatus',
			data: { status: 'disconnected' }
		}, '*');
	});

	// Send data channel status updates
	stream.addEventListener('dataChannelOpen', () => {
		window.parent.postMessage({
			type: 'pixelStreaming_dataChannelStatus',
			data: { status: 'connected' }
		}, '*');
	});

	stream.addEventListener('dataChannelClose', () => {
		window.parent.postMessage({
			type: 'pixelStreaming_dataChannelStatus',
			data: { status: 'disconnected' }
		}, '*');
	});

	// Listen for data from UE and forward to React app
	stream.addResponseEventListener('fromUE', (response: string) => {
		window.parent.postMessage({
			type: 'pixelStreaming_dataReceived',
			data: JSON.parse(response)
		}, '*');
	});
}
