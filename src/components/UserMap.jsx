import { MapContainer, TileLayer, CircleMarker, Tooltip } from 'react-leaflet';

const COLORS = { active: '#16a34a', away: '#d97706', offline: '#9ca3af' };

export default function UserMap({ users, details, selected, onSelect }) {
  const located = users.filter(u => u.location);
  return (
    <div className="map">
      <MapContainer center={[20.5, 76]} zoom={4} scrollWheelZoom style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {located.map(u => {
          const p = details.get(u.uid);
          const isSel = selected === u.uid;
          return (
            <CircleMarker
              key={u.uid}
              center={[u.location.lat, u.location.lng]}
              radius={isSel ? 10 : 6}
              pathOptions={{
                color: isSel ? '#1d4ed8' : '#ffffff',
                weight: isSel ? 3 : 1.5,
                fillColor: COLORS[u.state],
                fillOpacity: u.online ? 0.95 : 0.5,
              }}
              eventHandlers={{ click: () => onSelect(u.uid) }}
            >
              <Tooltip>
                <strong>{p?.name || 'Unknown user'}</strong>
                <br />
                {u.currentScreen}
                {u.location.city ? ` · ${u.location.city}` : ''}
              </Tooltip>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
