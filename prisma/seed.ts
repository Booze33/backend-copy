// prisma/seed.ts
import { faker } from '@faker-js/faker';
import bcrypt from 'bcrypt';
import prisma from '../src/config/prisma.js';

async function main() {
  console.log('Starting seed process...');

  // --- Seed Schools ---
  console.log('Seeding schools...');
  const schools = await Promise.all(
    Array.from({ length: 3 }).map(() =>
      prisma.school.create({
        data: {
          name: faker.company.name() + ' Secondary School',
          code: faker.string.alphanumeric({ length: 3 }).toUpperCase(),
          address: faker.location.streetAddress(),
          phone: faker.phone.number(),
          email: faker.internet.email().toLowerCase(),
          website: faker.internet.url(),
          principal: faker.person.fullName(),
          isActive: true,
        },
      })
    )
  );
  console.log(`Created ${schools.length} schools`);

  // --- Seed School Terms for each school ---
  console.log('Seeding school terms...');
  const allTerms = [];
  
  for (const school of schools) {
    // Create 3 terms for each school
    const currentYear = new Date().getFullYear();
    
    // First Term (Sept - Dec)
    const firstTerm = await prisma.schoolTerm.create({
      data: {
        schoolId: school.id,
        name: `First Term ${currentYear}`,
        startDate: new Date(currentYear, 8, 1), // September 1
        endDate: new Date(currentYear, 11, 15), // December 15
        isActive: true, // Current active term
      },
    });
    allTerms.push(firstTerm);

    // Second Term (Jan - April)
    const secondTerm = await prisma.schoolTerm.create({
      data: {
        schoolId: school.id,
        name: `Second Term ${currentYear}`,
        startDate: new Date(currentYear, 0, 8), // January 8
        endDate: new Date(currentYear, 3, 5), // April 5
        isActive: false,
      },
    });
    allTerms.push(secondTerm);

    // Third Term (April - July)
    const thirdTerm = await prisma.schoolTerm.create({
      data: {
        schoolId: school.id,
        name: `Third Term ${currentYear}`,
        startDate: new Date(currentYear, 3, 15), // April 15
        endDate: new Date(currentYear, 6, 20), // July 20
        isActive: false,
      },
    });
    allTerms.push(thirdTerm);
  }
  console.log(`Created ${allTerms.length} school terms`);

  // --- Generate School Days (excluding weekends and holidays) ---
  console.log('Generating school days...');
  
  for (const term of allTerms) {
    const schoolDays = [];
    const currentDate = new Date(term.startDate);
    const endDate = new Date(term.endDate);

    // List of holidays (simplified)
    const holidays = [
      new Date(2024, 11, 25), // Christmas
      new Date(2024, 11, 26), // Boxing Day
      new Date(2024, 0, 1),   // New Year
    ];

    while (currentDate <= endDate) {
      const dayOfWeek = currentDate.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isHoliday = holidays.some(
        h => h.toDateString() === currentDate.toDateString()
      );

      if (!isWeekend && !isHoliday) {
        schoolDays.push({
          termId: term.id,
          date: new Date(currentDate),
          dayType: 'SCHOOL_DAY',
          notes: null,
        });
      } else if (isHoliday) {
        schoolDays.push({
          termId: term.id,
          date: new Date(currentDate),
          dayType: 'HOLIDAY',
          notes: 'Public Holiday',
        });
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }

    if (schoolDays.length > 0) {
      await prisma.schoolDay.createMany({
        data: schoolDays,
        skipDuplicates: true,
      });
    }
  }
  console.log('School days generated!');

  // --- Seed Classes ---
  console.log('Seeding classes...');
  const levels = ['JSS 1', 'JSS 2', 'JSS 3', 'SSS 1', 'SSS 2', 'SSS 3'];
  const arms = ['A', 'B'];
  const classes: any[] = [];

  for (const school of schools) {
    for (const level of levels) {
      for (const arm of arms) {
        const cls = await prisma.class.create({
          data: {
            name: `${level}${arm}`,
            description: `${level} Arm ${arm}`,
            schoolId: school.id,
          },
        });
        classes.push(cls);
      }
    }
  }
  console.log(`Created ${classes.length} classes`);

  // --- Seed Parents with passwords ---
  console.log('Seeding parents...');
  const defaultPassword = await bcrypt.hash('password123', 10);
  
  const parents = await Promise.all(
    Array.from({ length: 50 }).map(async () => {
      const email = faker.internet.email().toLowerCase();
      return prisma.parent.create({
        data: {
          name: faker.person.fullName(),
          phone: faker.phone.number({ style: 'national' }).replace(/[^0-9]/g, '').slice(0, 11),
          email: email,
          address: faker.location.streetAddress(),
          picture: faker.image.avatar(),
          password: defaultPassword, // All parents have password: password123
          enableCheckInNotifications: true,
          enableCheckOutNotifications: true,
          enableLateArrivalAlerts: true,
          enableAbsenceAlerts: true,
        },
      });
    })
  );
  console.log(`Created ${parents.length} parents (password: password123)`);

  // --- Seed Students ---
  console.log('Seeding students...');
  const students = await Promise.all(
    Array.from({ length: 200 }).map(async () => {
      const selectedClass = classes[Math.floor(Math.random() * classes.length)];
      const email = faker.internet.email().toLowerCase();
      const phone = faker.phone.number({ style: 'national' }).replace(/[^0-9]/g, '').slice(0, 11);
      
      return prisma.student.create({
        data: {
          name: faker.person.fullName(),
          age: faker.number.int({ min: 10, max: 18 }),
          classId: selectedClass.id,
          schoolId: selectedClass.schoolId,
          parentId: parents[Math.floor(Math.random() * parents.length)].id,
          picture: faker.image.avatar(),
          address: faker.location.streetAddress(),
          admissionDate: faker.date.past({ years: 2 }),
          email: email,
          phone: phone,
          regNumber: faker.string.alphanumeric(10).toUpperCase(),
        },
      });
    })
  );
  console.log(`Created ${students.length} students`);

  // --- Seed QR Codes ---
  console.log('Seeding QR codes...');
  for (const student of students) {
    await prisma.qRCode.create({
      data: {
        code: faker.string.uuid(),
        studentId: student.id,
        url: `https://school.app/qr/${student.id}`,
        validUntil: faker.date.future({ years: 1 }),
      },
    });
  }
  console.log('QR codes created!');

  // --- Seed Attendance records ---
  console.log('Seeding attendance records...');
  
  for (const student of students) {
    // Get the active term for this student's school
    const activeTerm = allTerms.find(
      t => t.isActive && 
      classes.find(c => c.id === student.classId)?.schoolId === t.schoolId
    );

    if (!activeTerm) continue;

    // Get school days for this term
    const schoolDays = await prisma.schoolDay.findMany({
      where: {
        termId: activeTerm.id,
        dayType: 'SCHOOL_DAY',
      },
      orderBy: { date: 'asc' },
    });

    // Create attendance for random school days (70-90% attendance rate)
    const attendanceRate = faker.number.float({ min: 0.7, max: 0.9 });
    const daysToAttend = Math.floor(schoolDays.length * attendanceRate);
    const shuffledDays = faker.helpers.shuffle(schoolDays);
    const selectedDays = shuffledDays.slice(0, daysToAttend);

    for (const schoolDay of selectedDays) {
      const date = new Date(schoolDay.date);
      const year = date.getFullYear();
      const dayOfYear = Math.floor(
        (date.getTime() - new Date(year, 0, 0).getTime()) / (1000 * 60 * 60 * 24)
      );

      // Determine if late (10% chance)
      const isLate = Math.random() < 0.1;
      
      // Set check-in time
      const checkInTime = new Date(date);
      if (isLate) {
        // Late: between 8:15 and 9:30
        checkInTime.setHours(8, faker.number.int({ min: 15, max: 59 }), 0, 0);
      } else {
        // On time: between 7:00 and 8:00
        checkInTime.setHours(7, faker.number.int({ min: 0, max: 59 }), 0, 0);
      }

      // Set check-out time (80% have checkout)
      let checkOutTime: Date | null = null;
      let duration: number | null = null;
      
      if (Math.random() < 0.8) {
        checkOutTime = new Date(checkInTime);
        checkOutTime.setHours(checkInTime.getHours() + faker.number.int({ min: 6, max: 8 }));
        duration = Math.round((checkOutTime.getTime() - checkInTime.getTime()) / (1000 * 60));
      }

      await prisma.attendance.create({
        data: {
          checkInTime,
          checkOutTime,
          duration,
          year,
          day: dayOfYear,
          status: isLate ? 'late' : 'present',
          studentId: student.id,
          classId: student.classId,
        },
      });
    }
  }
  console.log('Attendance records created!');

  // --- Generate Attendance Reports ---
  console.log('Generating attendance reports...');
  
  for (const student of students) {
    const activeTerm = allTerms.find(
      t => t.isActive && 
      classes.find(c => c.id === student.classId)?.schoolId === t.schoolId
    );

    if (!activeTerm) continue;

    // Get school days count
    const totalSchoolDays = await prisma.schoolDay.count({
      where: {
        termId: activeTerm.id,
        dayType: 'SCHOOL_DAY',
      },
    });

    // Get attendance records
    const attendances = await prisma.attendance.findMany({
      where: {
        studentId: student.id,
        createdAt: {
          gte: activeTerm.startDate,
          lte: activeTerm.endDate,
        },
      },
    });

    const presentDays = attendances.filter(a => a.status === 'present' || a.status === 'late').length;
    const lateDays = attendances.filter(a => a.status === 'late').length;
    const absentDays = totalSchoolDays - presentDays;
    const attendanceRate = totalSchoolDays > 0 ? (presentDays / totalSchoolDays) * 100 : 0;

    await prisma.attendanceReport.create({
      data: {
        studentId: student.id,
        termId: activeTerm.id,
        totalSchoolDays,
        presentDays,
        lateDays,
        absentDays,
        attendanceRate,
      },
    });
  }
  console.log('Attendance reports generated!');

  // --- Seed Sample Notifications ---
  console.log('Seeding notifications...');
  
  for (const parent of parents.slice(0, 10)) { // First 10 parents get notifications
    const parentStudents = students.filter(s => s.parentId === parent.id);
    
    if (parentStudents.length > 0) {
      const student = parentStudents[0];
      
      // Create sample notifications
      await prisma.notification.createMany({
        data: [
          {
            parentId: parent.id,
            title: 'Check-in Alert',
            message: `${student.name} has arrived at school`,
            data: JSON.stringify({
              type: 'checkin',
              studentId: student.id,
              studentName: student.name,
            }),
            read: false,
            sentAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
          },
          {
            parentId: parent.id,
            title: 'Check-out Alert',
            message: `${student.name} has been picked up from school`,
            data: JSON.stringify({
              type: 'checkout',
              studentId: student.id,
              studentName: student.name,
            }),
            read: true,
            sentAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // Yesterday
          },
        ],
      });
    }
  }
  console.log('Sample notifications created!');

  // --- Create test admin user ---
  console.log('Creating test admin user...');
  const testSchool = schools[0];
  const adminPassword = await bcrypt.hash('admin123', 10);
  
  await prisma.user.create({
    data: {
      name: 'Test Admin',
      email: 'admin@test.com',
      password: adminPassword,
      role: 'ADMIN',
      schoolId: testSchool.id,
      isEmailVerified: true,
    },
  });
  console.log('Test admin created (email: admin@test.com, password: admin123)');

  console.log('\n✅ Seed complete!');
  console.log('\n📊 Summary:');
  console.log(`- ${schools.length} schools`);
  console.log(`- ${allTerms.length} school terms`);
  console.log(`- ${classes.length} classes`);
  console.log(`- ${parents.length} parents (password: password123)`);
  console.log(`- ${students.length} students`);
  console.log(`- Attendance records with realistic data`);
  console.log(`- Attendance reports generated`);
  console.log(`- Sample notifications created`);
  console.log('\n🔐 Test Credentials:');
  console.log('Admin: admin@test.com / admin123');
  console.log(`Parent: ${parents[0].email} / password123`);
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });