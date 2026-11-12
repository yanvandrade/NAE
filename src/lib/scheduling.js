export const appointmentTimes = ['08:00', '08:40', '09:20', '10:00', '10:40', '11:20', '13:20', '14:00', '14:40', '15:20', '16:00'];

export function availableTimes(appointments, duration) {
  const minutes = (time) => {
    const [hours, mins] = time.split(':').map(Number);
    return hours * 60 + mins;
  };
  return appointmentTimes.filter((time) => {
    const start = minutes(time);
    return !appointments.some((item) => {
      const otherStart = minutes(item.time);
      return start < otherStart + Number(item.duration || 40) && otherStart < start + Number(duration);
    });
  });
}
