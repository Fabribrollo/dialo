import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { communityIdParamsSchema } from '../validations/communitiesValidation.js';
import { attendanceSchema, createMeetingSchema, meetingParamsSchema, meetingSettingsSchema, updateMeetingSchema } from '../validations/meetingsValidation.js';
import * as meetings from '../services/meetingsService.js';
import { meetingSuggestionInput, suggestMeeting } from '../services/meetingSuggestionService.js';

// Se monta bajo communitiesRoutes, despues de authenticate.
const router = Router({ mergeParams: true });
const community = { params: communityIdParamsSchema };

router.get('/settings', validate(community), async (req, res) => {
  res.json(await meetings.getMeetingSettings(req.validated.params.id, req.user.id));
});
router.put('/settings', validate({ ...community, body: meetingSettingsSchema }), async (req, res) => {
  res.json(await meetings.replaceMeetingSettings(req.validated.params.id, req.user.id, req.validated.body));
});
router.post('/suggestion', validate({ ...community, body: meetingSuggestionInput }), async (req, res) => {
  res.json({ propuesta: await suggestMeeting(req.validated.params.id, req.user.id, req.validated.body) });
});
router.get('/', validate(community), async (req, res) => {
  res.json(await meetings.listMeetings(req.validated.params.id, req.user.id));
});
router.post('/', validate({ ...community, body: createMeetingSchema }), async (req, res) => {
  res.status(201).json({ reunion: await meetings.createMeeting(req.validated.params.id, req.user.id, req.validated.body) });
});
router.patch('/:idReunion', validate({ params: meetingParamsSchema, body: updateMeetingSchema }), async (req, res) => {
  const { id, idReunion } = req.validated.params;
  res.json({ reunion: await meetings.updateMeeting(id, idReunion, req.user.id, req.validated.body) });
});
router.delete('/:idReunion', validate({ params: meetingParamsSchema }), async (req, res) => {
  const { id, idReunion } = req.validated.params;
  await meetings.cancelMeeting(id, idReunion, req.user.id);
  res.status(204).end();
});
router.put('/:idReunion/attendance', validate({ params: meetingParamsSchema, body: attendanceSchema }), async (req, res) => {
  const { id, idReunion } = req.validated.params;
  res.json({ reunion: await meetings.setAttendance(id, idReunion, req.user.id, req.validated.body.asiste) });
});

export default router;
