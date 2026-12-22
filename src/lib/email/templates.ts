import { renderEmail } from './layout'

// The content of each system email. Callers pass the subject, text and html to sendEmail.

export function employeeInvitationEmail({ email, link }: { email: string; link: string }) {
  return {
    subject: 'Activate your JuanT employee account',
    ...renderEmail({
      preheader: 'Your HR team added you to JuanT. Activate your account within 48 hours.',
      eyebrow: 'Employee invitation',
      heading: 'Welcome to JuanT',
      paragraphs: [
        'Your HR team added you to JuanT, where you can view your records, file requests and see your payslips in one place.',
        'Activate your account and choose a password to get started.',
      ],
      details: [
        { label: 'Your work email', value: email },
        { label: 'Link expires', value: '48 hours after this email was sent' },
      ],
      action: { label: 'Activate my account', href: link },
      note: 'Did not expect this email? You can ignore it. Contact your HR team if the link has expired and you need a new invitation.',
    }),
  }
}

export function hrAdminInvitationEmail({ email, link }: { email: string; link: string }) {
  return {
    subject: 'Set up your JuanT HR workspace',
    ...renderEmail({
      preheader: 'You are invited to set up your company on JuanT as its HR Admin.',
      eyebrow: 'HR Admin invitation',
      heading: "Set up your company's workspace",
      paragraphs: [
        "You have been invited to create your company's JuanT workspace as its HR Admin.",
        'Open the link to enter your company information and choose your password. You can invite your team once the workspace is ready.',
      ],
      details: [
        { label: 'Invited email', value: email },
        { label: 'Link expires', value: '48 hours after this email was sent' },
      ],
      action: { label: 'Set up my workspace', href: link },
      note: 'Did not expect this email? You can ignore it, and no workspace will be created.',
    }),
  }
}

type DemoResult = {
  fullName: string
  companyName: string
  schedule: string
} & ({ approved: true; meetingLink: string } | { approved: false; reason: string; bookingLink: string | null })

export function demoResultEmail(result: DemoResult) {
  if (result.approved) {
    return {
      subject: 'Your JuanT demo is confirmed',
      ...renderEmail({
        preheader: 'Your demo is confirmed for ' + result.schedule + '.',
        eyebrow: 'Demo confirmed',
        heading: 'See you at your demo, ' + result.fullName,
        paragraphs: ['Your demo request for ' + result.companyName + ' has been approved. Open the meeting link at the scheduled time to join.'],
        details: [
          { label: 'Company', value: result.companyName },
          { label: 'Schedule', value: result.schedule },
        ],
        action: { label: 'Join the meeting', href: result.meetingLink },
        note: 'Need a different time? Submit a new request on the JuanT demo booking page.',
      }),
    }
  }

  return {
    subject: 'Update on your JuanT demo request',
    ...renderEmail({
      preheader: 'We could not confirm your requested demo time.',
      eyebrow: 'Demo request update',
      heading: 'We could not confirm this time',
      paragraphs: [
        'Hello ' + result.fullName + ', your demo request for ' + result.companyName + ' could not be approved.',
        'You can submit a new demo request for a different time.',
      ],
      details: [
        { label: 'Company', value: result.companyName },
        { label: 'Requested schedule', value: result.schedule },
        { label: 'Reason', value: result.reason },
      ],
      ...(result.bookingLink ? { action: { label: 'Book another time', href: result.bookingLink } } : {}),
    }),
  }
}
