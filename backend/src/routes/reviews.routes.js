import { Router } from 'express';
import mongoose from 'mongoose';
import { clerkClient } from '@clerk/express';
import Review from '../models/reviewsModel.js';
import Order from '../models/orderModel.js';
import Dish from '../models/dishesModel.js';
import Restaurant from '../models/restuarantModel.js';
import Notification from '../models/notificationsModel.js';
import { asyncHandler, requireUser, validateId } from '../middleware/auth.js';

const router = Router();

const refreshStats = async (Model, id, field) => {
    const [stats] = await Review.aggregate([
        { $match: { [field]: new mongoose.Types.ObjectId(id) } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } }
    ]);
    await Model.findByIdAndUpdate(id, {
        rating: stats ? Math.round(stats.avg * 10) / 10 : 0,
        reviewsCount: stats ? stats.count : 0
    });
};

// Busca no Clerk a foto ATUAL de cada pessoa que fez uma review
const withPhotos = async (reviews) => {
    const clerkIds = [...new Set(reviews.map((r) => r.userId?.clerkId).filter(Boolean))];
    const photos = new Map();

    try {
        // O Clerk aceita no máximo 100 usuários por pedido
        for (let i = 0; i < clerkIds.length; i += 100) {
            const result = await clerkClient.users.getUserList({
                userId: clerkIds.slice(i, i + 100),
                limit: 100
            });
            const users = Array.isArray(result) ? result : result.data;
            users.forEach((u) => photos.set(u.id, u.hasImage ? u.imageUrl : ''));
        }
    } catch (err) {
        console.error('Could not load photos from Clerk:', err);
    }

    return reviews.map((review) => {
        const user = review.userId;
        if (!user) return review;

        return {
            ...review,
            userId: {
                _id: user._id,
                name: user.name,
                // Se o Clerk falhar, usa a foto salva no Mongo
                imageUrl: photos.get(user.clerkId) ?? user.image ?? ''
            }
        };
    });
};

const findReviews = async (filter) => {
    const reviews = await Review.find(filter)
        .populate('userId', 'name image clerkId')
        .sort({ createdAt: -1, _id: -1 })
        .limit(0)
        .lean();
    return withPhotos(reviews);
};

const listReviews = (field) =>
    asyncHandler(async (req, res) => {
        res.json(await findReviews({ [field]: req.params.id }));
    });

router.get('/mine', requireUser, asyncHandler(async (req, res) => {
    const restaurants = await Restaurant.find({ ownerId: req.user._id }).select('_id').lean();
    if (restaurants.length === 0) return res.json([]);

    res.json(await findReviews({ restaurantId: { $in: restaurants.map((r) => r._id) } }));
}));

router.get('/mine/summary', requireUser, asyncHandler(async (req, res) => {
    const restaurants = await Restaurant.find({ ownerId: req.user._id }).select('_id').lean();
    if (restaurants.length === 0) return res.json({ average: 0, total: 0 });

    const [stats] = await Review.aggregate([
        { $match: { restaurantId: { $in: restaurants.map((r) => r._id) } } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } }
    ]);

    res.json({
        average: stats ? Math.round(stats.avg * 10) / 10 : 0,
        total: stats ? stats.count : 0
    });
}));

router.get('/restaurant/:id', validateId(), listReviews('restaurantId'));
router.get('/dish/:id', validateId(), listReviews('dishId'));

router.post('/', requireUser, asyncHandler(async (req, res) => {
    const { orderId, dishId, rating, title, description } = req.body;
    if (!mongoose.isValidObjectId(orderId) || !mongoose.isValidObjectId(dishId)) {
        return res.status(400).json({ message: 'Invalid orderId or dishId' });
    }

    const order = await Order.findOne({ _id: orderId, userId: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.status !== 'delivered') return res.status(400).json({ message: 'Order not delivered yet' });
    if (!order.items?.some((item) => String(item.dishId) === String(dishId))) {
        return res.status(400).json({ message: 'Dish is not part of this order' });
    }

    const exists = await Review.exists({ userId: req.user._id, orderId, dishId });
    if (exists) return res.status(409).json({ message: 'Dish already reviewed for this order' });

    let review;
    try {
        review = await Review.create({
            userId: req.user._id,
            restaurantId: order.restaurantId,
            dishId,
            orderId,
            rating,
            title,
            description
        });
    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({ message: 'Dish already reviewed for this order' });
        }
        if (err.name === 'ValidationError' || err.name === 'CastError') {
            return res.status(400).json({ message: err.message });
        }
        throw err;
    }

    try {
        await Promise.all([
            refreshStats(Dish, review.dishId, 'dishId'),
            refreshStats(Restaurant, review.restaurantId, 'restaurantId')
        ]);

        const restaurant = await Restaurant.findById(review.restaurantId);
        if (restaurant?.ownerId) {
            await Notification.create({
                userId: restaurant.ownerId,
                actorId: req.user._id,
                restaurantId: restaurant._id,
                dishId,
                orderId,
                rating: review.rating,
                title: req.user.name ?? 'The customer',
                description: `left a ${review.rating} star review`
            });
        }
    } catch (err) {
        console.error('Review side effects failed:', err);
    }

    res.status(201).json(review);
}));

export default router;