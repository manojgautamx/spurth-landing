// Two small, plain pictures of the Go With idea: the card you fill in when you
// reshare an activity, and the list where other people find you.
//
// These are illustrations, not the app's screens (the real ones aren't final),
// so they carry only what the idea needs: no phone frame, no glow, no
// gradients, no tiny type. Nothing here is interactive.
import React from 'react';
import { View, Text } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Fonts } from './theme/fonts';

const TEAL = '#90E7E2';
const MUTE = '#8C8C97';
const LINE = 'rgba(255,255,255,0.09)';

// Hidden from assistive tech and the pointer: it is a picture, and the text
// around it says what it shows.
function Card({ label, children }) {
  return (
    <View
      aria-hidden
      pointerEvents="none"
      style={{ width: '100%', borderRadius: 22, backgroundColor: '#131316', borderWidth: 1, borderColor: LINE, padding: 22 }}
    >
      <Text style={{ color: MUTE, fontSize: 11, letterSpacing: 1.2, fontFamily: Fonts.bold, marginBottom: 14 }}>{label}</Text>
      {children}
    </View>
  );
}

// One line of a card: a name on the left, a value on the right.
function Row({ label, first, children }) {
  return (
    <View
      style={{
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
        minHeight: 56, borderTopWidth: first ? 0 : 1, borderTopColor: LINE,
      }}
    >
      <Text style={{ color: MUTE, fontSize: 14, fontFamily: Fonts.medium }}>{label}</Text>
      {children}
    </View>
  );
}

function StepButton({ name }) {
  return (
    <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={name} size={15} color="#fff" />
    </View>
  );
}

// You picked an activity and want company: how many, and where to meet.
export function ReshareCard() {
  return (
    <Card label="RESHARE">
      <Text style={{ color: '#fff', fontSize: 20, lineHeight: 25, fontFamily: Fonts.extrabold, letterSpacing: -0.4 }}>
        Indie Artist Concert
      </Text>
      <Text style={{ color: MUTE, fontSize: 13.5, lineHeight: 19, fontFamily: Fonts.regular, marginTop: 4, marginBottom: 18 }}>
        Sat, 16 Jan · House of Music, Thamel
      </Text>

      <Row label="People with you">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <StepButton name="remove" />
          <Text style={{ color: '#fff', fontSize: 17, fontFamily: Fonts.bold }}>2</Text>
          <StepButton name="add" />
        </View>
      </Row>
      <Row label="Meet before">
        <Text style={{ color: '#fff', fontSize: 14, fontFamily: Fonts.semibold }}>Patan Dhoka · 5:15 PM</Text>
      </Row>

      <View style={{ marginTop: 14, height: 46, borderRadius: 99, backgroundColor: '#F4F4F6', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#0A0A0C', fontSize: 15, fontFamily: Fonts.bold }}>Reshare</Text>
      </View>
    </Card>
  );
}

const MATES = [
  { name: 'Aarav', looking: 2, what: 'Indie Artist Concert' },
  { name: 'Sita', looking: 1, what: 'Futsal at Mulpani' },
  { name: 'Nima', looking: 1, what: 'Sunrise at Swayambhu' },
];

// The other side: people who are going and want someone to go with.
export function FindMateCard() {
  return (
    <Card label="GO WITH">
      {MATES.map((m, i) => (
        <View
          key={m.name}
          style={{
            flexDirection: 'row', alignItems: 'center', gap: 12,
            paddingVertical: 14, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: LINE,
          }}
        >
          <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#25252B', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontSize: 15, fontFamily: Fonts.bold }}>{m.name[0]}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#fff', fontSize: 15, fontFamily: Fonts.bold }} numberOfLines={1}>
              {m.name}
              <Text style={{ color: TEAL, fontSize: 12.5, fontFamily: Fonts.medium }}>{'  '}looking for {m.looking}</Text>
            </Text>
            <Text style={{ color: MUTE, fontSize: 12.5, lineHeight: 18, fontFamily: Fonts.regular, marginTop: 2 }} numberOfLines={1}>
              {m.what}
            </Text>
          </View>
          <View style={{ height: 32, paddingHorizontal: 15, borderRadius: 99, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontSize: 13, fontFamily: Fonts.semibold }}>Join</Text>
          </View>
        </View>
      ))}
    </Card>
  );
}
